import { type WindowId } from './types'
import { createHash } from 'node:crypto'
import { createAppDirectory } from './app-directory'
import { TOOLS, checkCall, descriptionOf, stepsOf } from './policy'
import type { ComputerControl } from './control'
import type { createCoveredCheck } from './covered'
import type { CuaClient, CuaToolResult } from './native/cua-client'
import type { Args, SelfApp } from './types'
import { resolveCallTargets } from './targets'
import { resolveComputerWindow } from './placement'
import { linuxScreen } from './native/linux-display'

type NativeSpec = { name: string; description?: string; input_schema?: Args; inputSchema?: Args }
export type ToolCaller = { agent: string; session: string; name?: string; taskTitle?: string; signal?: AbortSignal; remainingMs?: () => number; preview?: boolean; humanViewer?: string }
// The message goes in the structured result too: some harnesses (Codex) show an agent only structuredContent, and a
// bare code left it unable to tell a missing permission from a broken App, so it fell back to other computer tools.
const failure = (code: string, message: string): CuaToolResult => ({ isError: true, content: [{ type: 'text', text: message }], structuredContent: { code, message } })
const object = (v: unknown): v is Args => !!v && typeof v === 'object' && !Array.isArray(v)

function staleRevision(result: CuaToolResult, name: string, args: Args): boolean {
  const data = result.structuredContent
  if (!result.isError || !data) return false
  if (object(data.refusal) && data.refusal.code === 'stale_revision') return true
  const failed = typeof data.failed_step === 'number' && Array.isArray(data.steps) ? data.steps[data.failed_step] : undefined
  if (name !== 'run_steps' || !object(failed)) return false
  if (failed.code === 'stale_revision') return true
  // A batch step may retain only the native refusal message.
  const step = stepsOf(args)[data.failed_step as number]
  return !!step?.tool && typeof step.args.ui_tree_revision === 'number' && failed.phase === 'action'
    && typeof failed.message === 'string' && failed.message.startsWith(`${step.tool} refused: `)
    && /ui_tree_revision (?:\d+ names no window|\d+ \(now \d+\)|for the window)/.test(failed.message)
}

function permissionState(result: CuaToolResult): Args | null {
  if (result.isError) return null
  if (object(result.structuredContent)) return result.structuredContent
  for (const block of result.content ?? []) {
    if (block.type !== 'text' || typeof block.text !== 'string') continue
    try { const state: unknown = JSON.parse(block.text); if (object(state)) return state } catch { /* Native text may not be JSON. */ }
  }
  return null
}

function fileCapture(args: unknown): boolean {
  return object(args) && (typeof args.screenshot_out_file === 'string' || typeof args.debug_image_out === 'string')
}

function needsScreen(name: string, args: Args): boolean {
  return fileCapture(args) || name === 'get_desktop_state' || name === 'zoom'
    || (name === 'get_window_state' && args.include_screenshot !== false)
    || (name === 'verify_state' && args.include_screenshot === true)
    || (name === 'run_steps' && (
      fileCapture(args.observe) || (object(args.observe) && args.observe.include_screenshot === true)
      || stepsOf(args).some(step => step !== null && fileCapture(step.args))
    ))
}

/** Called by the App's MCP adapter with gateway-stamped caller identity, never tool arguments. */
const hasScreen = (env: { DISPLAY?: string; WAYLAND_DISPLAY?: string }) => Boolean(env.DISPLAY || env.WAYLAND_DISPLAY)

export function createComputerTools(input: {
  cua: CuaClient
  specs: NativeSpec[]
  platform: NodeJS.Platform
  /** Display variables seen by the driver; defaults to this process environment. */
  display?: { DISPLAY?: string; WAYLAND_DISPLAY?: string }
  protectedHost(): Promise<SelfApp> | SelfApp
  control?: ComputerControl
  covered?: ReturnType<typeof createCoveredCheck>
  observed?(value: { caller: ToolCaller; owner: string; name: string; args: Args; pid?: number; windowId?: WindowId; result: CuaToolResult }): void
}) {
  const specs = new Map(input.specs.map(spec => [spec.name, spec]))
  const definitions = new Map(TOOLS.map(tool => {
    const native = specs.get(tool.cua)
    if (!native) throw new Error(`Native tool documentation is missing: ${tool.cua}`)
    const schema = native.input_schema ?? native.inputSchema
    if (!object(schema) || schema.type !== 'object' || !object(schema.properties)) throw new Error(`Invalid native tool schema: ${tool.cua}`)
    const properties = { ...schema.properties }
    delete properties.session
    // The upgraded driver can opt into input while the OS session is locked.
    // The App does not expose unverified input, even for a confirmed call.
    delete properties.locked_input
    if (input.platform === 'linux') {
      // Linux retains the earlier driver; its tool schema has no revision.
      delete properties.ui_tree_revision
      delete properties.post_action_wait
      delete properties.literal
      delete properties.screenshot_format
      delete properties.screenshot_quality
    }
    if (tool.confirm) properties.confirmed = { type: 'boolean', description: 'Set true only after the person explicitly approved this foreground or destructive action through the agent’s existing conversation. This flag is not approval by the App.' }
    const required = Array.isArray(schema.required) ? schema.required.filter(key => key !== 'session' && (tool.cua !== 'get_window_state' || key !== 'window_id')) : []
    return [tool.cua, { tool, native, schema, public: { name: tool.cua, description: descriptionOf(tool, native), inputSchema: { ...schema, properties, required }, annotations: { readOnlyHint: tool.kind === 'look', destructiveHint: tool.cua === 'kill_app' } } }] as const
  }))
  const apps = createAppDirectory()
  return {
    list: () => [...definitions.values()].map(value => value.public),
    dispose: apps.clearCurrentWindows,
    async call(name: string, args: Args, caller: ToolCaller): Promise<CuaToolResult> {
      const definition = definitions.get(name)
      if (!definition) return failure('not_found', 'This App does not expose that native tool.')
      if (!caller.agent || !caller.session) return failure('not_granted', 'An agent and its bound task are required.')
      if (input.platform !== 'darwin' && input.platform !== 'win32' && input.platform !== 'linux') return failure('unsupported', 'This platform has no supported Computer Use driver.')
      if (input.platform === 'linux' && !hasScreen(input.display ?? { ...process.env, ...linuxScreen(process.env) })) return failure('unavailable', 'This computer has no screen (no X11 or Wayland display). Start a desktop or virtual display session for the account running Gugu, then retry. No input was sent.')
      if (['session', 'device', 'device_id', 'agent'].some(key => key in args)) return failure('invalid_args', 'Caller and machine identity cannot be supplied as tool arguments.')
      const { confirmed, ...forwardArgs } = args
      if (caller.signal?.aborted) return failure('cancelled', 'This operation was cancelled before it was sent.')
      const self = await input.protectedHost()
      if (!self.pids.size || !self.names.size) return failure('unavailable', 'The protected host identity could not be checked.')
      const checked = checkCall(name, forwardArgs, self, input.platform)
      if (checked.refused) return failure('invalid_args', checked.refused)
      const tool = definition.tool
      if ((tool.confirm === 'always' || checked.foreground) && confirmed !== true) {
        const question = tool.question?.(forwardArgs) ?? checked.question ?? 'This will bring the target window to the foreground and may interrupt the person’s pointer or keyboard focus.'
        return failure('needs_confirmation', `${question} Ask the person using AskUserQuestion or the existing conversation. Only after their explicit approval retry with confirmed: true. No input was sent; this tool does not wait for an answer.`)
      }
      if (caller.signal?.aborted) return failure('cancelled', 'This operation was cancelled before it was sent.')
      const owner = 'gugu-' + createHash('sha256').update(caller.agent + '\0' + caller.session).digest('hex').slice(0, 20)
      // The App's source callback owns this viewer id; it is never accepted from tool arguments.
      // Disconnecting a person's input cannot retire an agent's or another viewer's native lane.
      const lane = caller.humanViewer ? owner + '-human-' + createHash('sha256').update(caller.humanViewer).digest('hex').slice(0, 12)
        : caller.preview ? owner + '-preview' : owner
      const launching = name === 'launch_app'
      const target = await resolveCallTargets({ name, args: forwardArgs, owner, apps, native: input.cua, signal: caller.signal,
        ...(tool.kind === 'act' ? { control: input.control } : {}) })
      if (target.stopped) return failure('revoked', target.stopped)
      const { pid, windowId, targetPids } = target
      if ([pid, ...targetPids].some(pid => pid !== undefined && self.pids.has(pid))) return failure('invalid_args', 'The target belongs to the protected host.')
      const identity = { sessionId: caller.session, ...(caller.agent.startsWith('user:') ? { agentId: caller.agent } : {}), ...(caller.name ? { callerName: caller.name } : {}), ...(caller.taskTitle ? { taskTitle: caller.taskTitle } : {}) }
      let handle = tool.kind === 'act' ? input.control?.begin({
        ...identity,
        ...(launching ? { deferAttachment: true } : {}),
        ...(pid === undefined ? {} : { pid, appName: apps.nameOf(pid) }),
        ...(targetPids.some(target => target !== pid) ? { targetPids } : {}), windowId,
      }) : undefined
      if (handle && 'refused' in handle) return failure('revoked', handle.refused)
      const signal = handle ? caller.signal ? AbortSignal.any([caller.signal, handle.signal]) : handle.signal : caller.signal
      try {
        if (input.platform === 'darwin') {
          // Only the process that executes native operations can authorize them.
          // A helper's TCC status can belong to a different responsible process.
          const state = permissionState(await input.cua.callTool('check_permissions', { prompt: false }, { signal, lane, timeoutMs: 15_000, ...(caller.remainingMs ? { remainingMs: caller.remainingMs } : {}) }))
          if (!state || typeof state.accessibility !== 'boolean' || typeof state.screen_recording !== 'boolean') return failure('unavailable', 'The native driver could not check its system permissions. No input was sent.')
          const missing = [...(!state.accessibility ? ['Accessibility'] : []), ...(!state.screen_recording ? ['Screen Recording'] : [])]
          if (!state.accessibility || (!state.screen_recording && needsScreen(name, forwardArgs))) {
            return failure('os_permission', `${missing.join(' and ')} permission is missing on this computer. The person must grant it before this operation can continue. The Computer Use page beside this task (also the App's settings page) now lists what is missing with an Allow button for each; macOS then lists 咕咕 and they turn it on, and the page shows Allowed by itself. No permission prompt or input was sent by this tool. Tell the person exactly that using the existing conversation, then retry after they report completion.`)
          }
        }
        if (handle?.signal.aborted) return failure('revoked', String(handle.signal.reason))
        if (signal?.aborted) return failure('cancelled', 'This operation was cancelled before it was sent.')
        // Only a pure read may reuse this owner's exact window for the explicitly supplied process.
        const reuseWindow = name === 'get_window_state' && forwardArgs.window_id === undefined
        let observedWindowId = windowId
        if (reuseWindow) {
          if (fileCapture(forwardArgs)) return failure('invalid_args', 'Pass window_id explicitly when writing a screenshot to disk.')
          const currentWindowId = !caller.preview && !caller.humanViewer && pid === forwardArgs.pid
            ? apps.currentWindowOf(owner, pid)
            : undefined
          if (currentWindowId === undefined) return failure('invalid_args', 'No current window for this process in this task. Use list_windows and pass window_id explicitly.')
          forwardArgs.window_id = observedWindowId = currentWindowId
        }
        const forward = object(definition.schema.properties) && 'session' in definition.schema.properties ? { ...forwardArgs, session: lane } : forwardArgs
        let result = await input.cua.callTool(name, forward, { signal, lane, ...(caller.remainingMs ? { remainingMs: caller.remainingMs } : {}), timeoutMs: caller.preview ? 10_000 : tool.timeoutMs?.(args) ?? 60_000 })
        if (handle?.signal.aborted) return failure('revoked', String(handle.signal.reason))
        if (name === 'get_window_state' && !result.isError && !caller.humanViewer && observedWindowId !== undefined && input.covered) result = await input.covered(result, observedWindowId, signal)
        const failedIndex = result.structuredContent?.failed_step
        let refreshTarget = name === 'run_steps'
          ? typeof failedIndex === 'number' && Number.isSafeInteger(failedIndex) && failedIndex >= 0
            ? target.recoverableStepTargets?.[failedIndex] : undefined
          : target
        if (name === 'run_steps' && refreshTarget) {
          const reports = result.structuredContent?.steps
          const step = Array.isArray(reports) && typeof failedIndex === 'number' ? reports[failedIndex] : undefined
          const reported = object(step) && object(step.target) ? step.target.window : undefined
          const executed = result.structuredContent?.executed
          const wrongIndex = (typeof executed === 'number' && executed !== Number(failedIndex) + 1)
            || (object(step) && typeof step.index === 'number' && step.index !== failedIndex)
          // A receipt can veto an already-admitted window, never grant a new one.
          const mustMatch = reported !== undefined || ('requiresReceipt' in refreshTarget && refreshTarget.requiresReceipt)
          if (wrongIndex || (mustMatch && (!object(reported) || reported.pid !== refreshTarget.pid || reported.window_id !== refreshTarget.windowId))) {
            refreshTarget = undefined
          }
        }
        if (staleRevision(result, name, forwardArgs) && refreshTarget?.pid !== undefined
          && refreshTarget.windowId !== undefined && !signal?.aborted) {
          const { pid, windowId } = refreshTarget
          // A fresh read changes the plan, not the result of the old action.
          // Never reuse an element index or resend a batch that may have partially run.
          const readArgs = { pid, window_id: windowId, include_screenshot: false, session: lane }
          try {
            const fresh = await input.cua.callTool('get_window_state', readArgs, {
              signal, lane, timeoutMs: 5_000, ...(caller.remainingMs ? { remainingMs: caller.remainingMs } : {}),
            })
            const state = fresh.structuredContent
            if (!signal?.aborted && !fresh.isError && state?.pid === pid && state.window_id === windowId
              && typeof state.ui_tree_revision === 'number') {
              apps.learn(owner, state, readArgs)
              return {
                ...result,
                content: [
                  ...(result.content ?? []),
                  { type: 'text', text: name === 'run_steps'
                    ? 'Fresh window state follows. Replan the refused step and remaining steps; do not replay steps already reported as run.'
                    : 'Fresh window state follows. Choose the next action from this new tree and revision.' },
                  ...(fresh.content ?? []).filter(block => block.type === 'text'),
                ],
                structuredContent: { ...result.structuredContent, fresh_window_state: state },
              }
            }
          } catch { /* Keep the original refusal if a fresh exact read is unavailable. */ }
          if (handle?.signal.aborted) return failure('revoked', String(handle.signal.reason))
        }
        if (result.isError !== true) {
          // A reused read, display sampling, or listing cannot establish a new current window.
          if (!reuseWindow && !caller.preview && !caller.humanViewer && pid !== undefined && windowId !== undefined) {
            const data = object(result.structuredContent) ? result.structuredContent : {}
            const addressed = object(data.target) ? data.target : data
            const seen = name === 'get_window_state' && addressed.pid === pid && addressed.window_id === windowId
            const acted = tool.kind === 'act' && name !== 'run_steps' && !launching
              && apps.pidOf(owner, forwardArgs) === pid && apps.windowOf(owner, forwardArgs) === windowId
              && (addressed.pid === undefined || addressed.pid === pid) && (addressed.window_id === undefined || addressed.window_id === windowId)
            if (seen || acted) apps.rememberCurrentWindow(owner, pid, windowId)
          }
          apps.learn(owner, result.structuredContent, launching ? { ...forwardArgs, app: forwardArgs.name ?? forwardArgs.bundle_id ?? forwardArgs.app } : forwardArgs)
          if (launching && input.control && object(result.structuredContent)) {
            const launchedPid = apps.pidOf(owner, result.structuredContent)
            if (launchedPid !== undefined) {
              const window = resolveComputerWindow(result.structuredContent, { pid: launchedPid })
              handle?.end()
              const attached = input.control.begin({ ...identity, pid: launchedPid, appName: apps.nameOf(launchedPid), ...(window ? { windowId: window.windowId } : {}) })
              if ('refused' in attached) return failure('revoked', attached.refused)
              handle = attached
            }
          }
        }
        // Observation is presentation only; it never changes an operation's result.
        if (!caller.preview) {
          try { input.observed?.({ caller, owner, name, args: forwardArgs, pid, windowId: observedWindowId, result }) } catch { /* The preview may be unavailable. */ }
        }
        return result
      } catch (error) {
        if (handle?.signal.aborted) return failure('revoked', String(handle.signal.reason))
        throw error
      } finally { handle?.end() }
    },
  }
}

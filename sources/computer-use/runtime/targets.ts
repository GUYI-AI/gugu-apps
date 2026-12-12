import { isWindowId, type WindowId } from './types'
import type { AppDirectory } from './app-directory'
import type { ComputerControl } from './control'
import type { CuaClient } from './native/cua-client'
import { resolveComputerWindow } from './placement'
import { stepsOf } from './policy'
import type { Args } from './types'

const record = (v: unknown): v is Args => !!v && typeof v === 'object' && !Array.isArray(v)
const number = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const lower = (v: unknown) => typeof v === 'string' ? v.trim().toLowerCase() : ''
type Target = { pid?: number; windowId?: WindowId; stopped?: string }

/** Final #1606 target semantics: identify input independently of bar placement. */
export async function resolveCallTargets(input: {
  name: string; args: Args; owner: string; apps: AppDirectory; control?: ComputerControl
  native: CuaClient; signal?: AbortSignal
}) {
  const launching = input.name === 'launch_app'
  const named = new Map<string, Promise<Target>>()
  const targetOf = async (args: Args): Promise<Target> => {
    const explicit = record(args.target) && number(args.target.pid) ? args.target.pid : number(args.pid) ? args.pid : undefined
    if (!launching && input.control && lower(args.app) && explicit === undefined && typeof args.element_token !== 'string') {
      const key = JSON.stringify([args.app, args.window])
      let pending = named.get(key)
      if (!pending) {
        pending = (async () => {
          const options = { signal: input.signal, timeoutMs: 5_000, lane: input.owner }
          try {
            const listed = await input.native.callTool('list_windows', { app: args.app, on_screen_only: true }, options)
            const raw = listed.structuredContent
            if (!listed.isError && record(raw) && Array.isArray(raw.windows)) {
              const data = { ...raw, windows: raw.windows.filter(w => !lower(args.window) || (record(w) && lower(w.title).includes(lower(args.window)))) }
              const pids = new Set(data.windows.flatMap(w => record(w) && number(w.pid) && w.pid > 0 ? [w.pid] : []))
              if (pids.size === 1) {
                const pid = [...pids][0]!
                input.apps.learn(input.owner, data, args)
                const window = resolveComputerWindow(data, { pid, ...(isWindowId(args.window_id) ? { windowId: args.window_id } : {}) })
                return { pid, ...(window ? { windowId: window.windowId } : {}) }
              }
            }
          } catch { /* An unavailable window is not permission to ignore a Stop. */ }
          try {
            const listed = await input.native.callTool('list_apps', {}, options)
            const raw = listed.structuredContent
            if (!listed.isError && record(raw) && Array.isArray(raw.apps)) {
              const matched = raw.apps.filter(app => record(app) && [app.name, app.app_name, app.bundle_id].some(name => lower(name) === lower(args.app)))
              const pids = new Set(matched.flatMap(app => record(app) && number(app.pid) && app.pid > 0 ? [app.pid] : []))
              if (pids.size === 1) {
                const pid = [...pids][0]!
                input.apps.learn(input.owner, { ...raw, pid, apps: matched }, args)
                return { pid }
              }
            }
          } catch { /* Unknown identity does not turn display failure into an input gate. */ }
          const known = input.apps.pidOf(input.owner, args)
          const stopped = known !== undefined ? input.control?.stoppedFor(known) : null
          return stopped ? { stopped } : {}
        })()
        named.set(key, pending)
      }
      return pending
    }
    return { pid: input.apps.pidOf(input.owner, args), windowId: input.apps.windowOf(input.owner, args) }
  }
  const batch = input.name === 'run_steps' ? stepsOf(input.args) : null
  const hasOwnTarget = (args: Args) => ['target', 'pid', 'app', 'element_token'].some(key => args[key] !== undefined)
  const stepTargets = batch ? await Promise.all(batch.map(step => step?.tool ? targetOf(
    hasOwnTarget(step.args) ? step.args : { ...input.args, ...step.args },
  ) : undefined)) : null
  const targets = stepTargets ? stepTargets.filter((target): target is Target => target !== undefined) : [await targetOf(input.args)]
  const hasWindow = (args: Args) => ['target', 'pid', 'window_id', 'app', 'window'].some(key => args[key] !== undefined)
  const exactWindow = (args: Args): Target | undefined => {
    if (args.app !== undefined || args.window !== undefined) return undefined
    const exact = record(args.target) ? args.target : args
    return number(exact.pid) && isWindowId(exact.window_id) ? { pid: exact.pid, windowId: exact.window_id } : undefined
  }
  // Track window context in driver step order. A wait selects its window
  // before the action; an actionless expectation can select the next window.
  let inherited = exactWindow(input.args)
  let selected = hasWindow(input.args)
  let requiresReceipt = false
  const recoverableStepTargets = batch?.map((step, index) => {
    const select = (args: Args, fromWait = false) => {
      if (!hasWindow(args)) return
      selected = true
      inherited = exactWindow(args)
      requiresReceipt = fromWait
    }
    if (step?.waitFor) select(step.waitFor, true)
    if (!step?.tool) {
      for (const check of step?.expects ?? []) select(check, true)
      return undefined
    }
    const { args } = step
    select(args)
    if (typeof args.element_token === 'string') {
      const target = stepTargets?.[index]
      if (!selected) {
        selected = true
        inherited = target
      }
      return target && number(target.pid) && isWindowId(target.windowId) ? { ...target, requiresReceipt } : undefined
    }
    return inherited ? { ...inherited, requiresReceipt } : undefined
  })
  // These derived exact targets participate in the same protected-host/Stop
  // admission as explicitly addressed actions, before anything is dispatched.
  const admitted = [...targets, ...(recoverableStepTargets?.flatMap(target => target ? [target] : []) ?? [])]
  const first = targets[0]
  const app = first && targets.every(other => other.pid === first.pid) ? first : undefined
  return {
    recoverableStepTargets,
    pid: app?.pid ?? (launching ? input.apps.pidOf(input.owner, { app: input.args.name ?? input.args.bundle_id }) : undefined),
    windowId: app && targets.every(other => other.windowId === app.windowId) ? app.windowId : undefined,
    targetPids: [...new Set(admitted.flatMap(target => target.pid !== undefined ? [target.pid] : []))],
    stopped: targets.find(target => target.stopped)?.stopped,
  }
}

// @@@covered-window - a window wholly behind others may stand still: macOS tells Chrome nobody sees it and Chrome stops
// drawing; an X11 server without a compositor gives black. Whether that is so is decided here only; the page beside the
// task and the agent both read `covered_note` of the result.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { CuaClient, CuaToolResult } from './native/cua-client'
import type { Bounds } from './placement'
import { isWindowId, type WindowId } from './types'

export const COVERED_NOTE = 'Another window covers all of this window, so a screenshot of it may be out of date. Do not click by it. Go by the window’s text (its accessibility tree) instead. If that has no page content, ask the person to uncover the window, then look again.'

type Shown = { window_id: WindowId; z_index: number; bounds: Bounds }
const shown = (value: unknown): value is Shown => {
  const w = value as Partial<Shown> & { is_on_screen?: boolean; on_current_space?: boolean } | null
  return !!w && isWindowId(w.window_id) && Number.isInteger(w.z_index) && w.is_on_screen !== false && w.on_current_space !== false
    && !!w.bounds && [w.bounds.x, w.bounds.y, w.bounds.width, w.bounds.height].every(Number.isFinite)
}

/** Whether these together leave no point of it in the open: every cell their edges cut it into lies in one of them. */
export function whollyCovered(it: Bounds, over: Bounds[]): boolean {
  const cuts = (from: number, size: number, edges: number[]) => [...new Set([from, ...edges.filter(edge => edge > from && edge < from + size), from + size])].sort((a, b) => a - b)
  const xs = cuts(it.x, it.width, over.flatMap(w => [w.x, w.x + w.width])), ys = cuts(it.y, it.height, over.flatMap(w => [w.y, w.y + w.height]))
  return xs.slice(1).every((right, i) => ys.slice(1).every((bottom, j) =>
    over.some(w => w.x <= xs[i]! && w.x + w.width >= right && w.y <= ys[j]! && w.y + w.height >= bottom)))
}

// The driver's list has no opacity, and the system does not count a window that is a little see-through as covering.
const OPACITIES = `ObjC.import('CoreGraphics'); JSON.stringify(ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(1, 0))).map(w => [w.kCGWindowNumber, w.kCGWindowAlpha]))`
async function askOpacities(signal?: AbortSignal): Promise<[number, number][]> {
  const { stdout } = await promisify(execFile)('/usr/bin/osascript', ['-l', 'JavaScript', '-e', OPACITIES], { timeout: 5_000, maxBuffer: 1024 * 1024, signal })
  return JSON.parse(stdout) as [number, number][]
}
/** A page that shows the picture asks more than once a second. */
const OPACITY_MS = 2_000

export function createCoveredCheck({ cua, platform, opacities = askOpacities, now = Date.now, warn }: {
  cua: Pick<CuaClient, 'callTool'>; platform: NodeJS.Platform; opacities?: typeof askOpacities; now?: () => number; warn(error: unknown): void
}) {
  let known = { at: -Infinity, of: new Map<WindowId, number>() }
  /** The same result, or with `covered_note` when its window lies wholly behind others. */
  return async (result: CuaToolResult, windowId: WindowId, signal?: AbortSignal): Promise<CuaToolResult> => {
    try {
      const listed = await cua.callTool('list_windows', { on_screen_only: true }, { signal, lane: 'computer-use-covered', timeoutMs: 2_000 })
      const windows = (Array.isArray(listed.structuredContent?.windows) ? listed.structuredContent.windows : []).filter(shown)
      const it = windows.find(w => w.window_id === windowId)
      if (!it) return result
      let over = windows.filter(w => w.z_index > it.z_index)
      if (!whollyCovered(it.bounds, over.map(w => w.bounds))) return result
      if (platform === 'darwin') {
        if (now() - known.at > OPACITY_MS || over.some(w => !known.of.has(w.window_id))) known = { of: new Map(await opacities(signal)), at: now() }
        over = over.filter(w => (known.of.get(w.window_id) ?? 1) >= 1)
        if (!whollyCovered(it.bounds, over.map(w => w.bounds))) return result
      }
      return { ...result, content: [{ type: 'text', text: COVERED_NOTE }, ...(result.content ?? [])], structuredContent: { ...result.structuredContent, covered_note: COVERED_NOTE } }
    } catch (error) { if (!signal?.aborted) warn(error); return result }
  }
}

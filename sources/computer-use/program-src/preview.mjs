import { AsyncResource } from 'node:async_hooks';
import { PNG } from 'pngjs';
import { cursorOnWindow, resolveComputerWindow, isWindowId } from '../app/program/native-runtime.mjs';
import { createPreviewInput, pictureCoordinateKey } from './preview-input.mjs';
import { computerPresentation, presentationTarget } from './presentation.mjs';

const record = value => value && typeof value === 'object' && !Array.isArray(value);
const positive = value => Number.isSafeInteger(value) && value > 0;
const key = target => target ? `${target.pid}:${target.window_id}` : '';
const line = value => String(value).split('\n')[0].slice(0, 200);
const imageOf = result => result?.content?.findLast(block => block.type === 'image' && block.mimeType === 'image/png');
const coveredIn = result => typeof result?.structuredContent?.covered_note === 'string';
const argsForDisplay = args => Object.fromEntries(Object.entries(args).filter(([key]) =>
  ['app', 'name', 'bundle_id', 'text', 'key', 'keys', 'value', 'direction'].includes(key)).map(([key, value]) =>
  [key, typeof value === 'string' ? value.slice(0, 160) : Array.isArray(value) ? value.slice(0, 8).map(v => String(v).slice(0, 32)) : value]));

/** The encoded density may shrink; source coordinates stay those of this actual capture. */
export function projectionPng(base64) {
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length < 24 || bytes.readUInt32BE(0) !== 0x89504e47) throw new Error('The window capture is not a PNG.');
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  if (!positive(width) || !positive(height) || width > 8192 || height > 8192 || width * height > 16_777_216) throw new Error('The window capture dimensions are unsupported.');
  const original = PNG.sync.read(bytes, { checkCRC: true });
  if (bytes.length <= 512 * 1024) return { width, height, mime: 'image/png', data: bytes.toString('base64') };
  for (let scale = Math.min(.75, 1280 / Math.max(width, height)); scale >= 1 / Math.max(width, height); scale *= .7) {
    const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
    const image = new PNG({ width: w, height: h });
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const at = (Math.min(height - 1, Math.floor(y * height / h)) * width + Math.min(width - 1, Math.floor(x * width / w))) * 4;
      image.data.set(original.data.subarray(at, at + 4), (y * w + x) * 4);
    }
    const encoded = PNG.sync.write(image);
    if (encoded.length <= 512 * 1024) return { width, height, mime: 'image/png', data: encoded.toString('base64') };
  }
  throw new Error('The window capture could not fit the preview transport.');
}

/** Task-private metadata and resources; pixels only enter the host's authorized projection transport. */
export function createComputerPreview({ projection, native, tools, control, showTaskPages, readContext, notify = async () => {}, log = console, now = Date.now, platform = process.platform }) {
  const tasks = new Map();
  const callActions = new WeakMap(), actionTargets = new WeakMap(), actionIds = new WeakMap(), actionLocales = new WeakMap();
  let nextAction = 0;
  const shown = new Set(), showing = new Set(), failedAt = new Map();
  const background = new AsyncResource('ComputerUsePreview');
  const detached = work => background.runInAsyncScope(work);
  let disposed = false;
  const report = error => { try { log.warn({ error: String(error) }, 'Computer Use preview failed'); } catch {} };
  const attempt = work => { try { void Promise.resolve(work()).catch(report); } catch (error) { report(error); } };
  const changed = () => attempt(() => notify({ method: 'notifications/computer-use/changed' }));
  const valid = state => !disposed && !state.abort.signal.aborted && tasks.get(state.session) === state;
  const clearPresentation = state => {
    if (state.source?.present) detached(() => attempt(() => state.source.present(null)));
  };
  const present = state => {
    const frame = state.frames.at(-1);
    if (!valid(state) || !state.source?.present || !frame || frame.epoch !== state.epoch) return;
    const actions = state.actions.filter(value => actionTargets.get(value) === key(state.target));
    const action = actions.findLast(value => value.status === 'running') ?? actions.at(-1);
    const value = computerPresentation(frame.presentationFrame, state.target, frame.cursor, action,
      action && actionIds.get(action), !!control?.stoppedFor(state.target?.pid), action && actionLocales.get(action));
    detached(() => attempt(() => state.source.present(value)));
  };
  const retire = state => {
    clearTimeout(state.later); state.later = null;
    clearPresentation(state);
    state.abort.abort();
    state.input?.close();
    state.frames.length = 0;
    if (tasks.get(state.session) === state) tasks.delete(state.session);
  };
  const close = state => {
    retire(state);
    if (state.source) detached(() => attempt(() => state.source.close()));
  };
  function open(caller) {
    let state = tasks.get(caller.session);
    if (state) {
      tasks.delete(caller.session); tasks.set(caller.session, state);
      if (!state.source && !state.opening && now() - state.acquireAt >= 60_000) acquire(state);
      return state;
    }
    state = { session: caller.session, caller: { ...caller, signal: undefined, remainingMs: undefined },
      abort: new AbortController(), actions: [], frames: [], target: null, epoch: 0,
      coordinateRevision: 0, coordinateKey: null,
      lastAt: -Infinity, took: 0, capture: null, publishing: Promise.resolve(), source: null, opening: true, problem: null, waiting: false, targetClosed: false };
    state.input = createPreviewInput({ state: () => state, valid, tools, control, now, platform,
      refresh: () => detached(async () => {
        await state.capture;
        if (!valid(state)) return;
        state.lastAt = -Infinity;
        await capture(state);
      }) });
    tasks.set(caller.session, state);
    if (tasks.size > 16) close(tasks.values().next().value);
    acquire(state);
    return state;
  }
  function acquire(state) {
    state.opening = true; state.acquireAt = now();
    // Only acquisition uses the actual live call. Later refresh/publish uses this held resource.
    try {
      const opening = projection.create({
        input: (input, context) => detached(() => state.input.input(input, context)),
        disconnect: async viewer => state.input.disconnect(viewer),
        refresh: () => detached(() => capture(state)),
        close: async () => { retire(state); changed(); },
      });
      state.sourceReady = Promise.resolve(opening).then(source => detached(() => {
        state.opening = false;
        if (!valid(state)) { attempt(() => source.close()); return; }
        state.source = source; changed();
      })).catch(error => detached(() => {
        if (valid(state)) { state.opening = false; state.problem = line(error); changed(); }
      }));
    } catch (error) { state.opening = false; state.problem = line(error); }
  }
  function publish(state, result, cursor, epoch) {
    const image = imageOf(result);
    if (!image) return;
    const at = new Date(now()).toISOString();
    // The queue keeps publications ordered even when tool calls finish together.
    state.publishing = state.publishing.catch(report).then(() => detached(async () => {
      await state.sourceReady;
      if (!valid(state) || state.epoch !== epoch || !state.source) return;
      const frame = projectionPng(image.data);
      if (result.structuredContent?.screenshot_width !== frame.width || result.structuredContent?.screenshot_height !== frame.height) cursor = null;
      const target = state.target && { ...state.target };
      const raw = result.structuredContent, bounds = raw?.window_bounds;
      // Include the native window size: equal PNG dimensions can still represent
      // a different scale. Do not revive an old intent if the size later returns.
      const coordinateKey = pictureCoordinateKey(frame.width, frame.height, bounds);
      if (state.coordinateKey !== coordinateKey) {
        state.coordinateKey = coordinateKey;
        state.coordinateRevision++;
        // Revoke admission synchronously, including operations already awaiting
        // native permission checks. A later unknown result cannot undo input.
        state.input.invalidate();
      }
      const coordinateRevision = state.coordinateRevision;
      const identity = presentationTarget(target, epoch);
      const sequence = await state.source.publish({ ...frame, ...(identity ? { target: identity } : {}) });
      if (!valid(state) || state.epoch !== epoch) return;
      state.frames.push({ sequence, width: frame.width, height: frame.height, cursor, epoch, coordinateRevision, coordinateKey,
        inputReady: !!target?.window_id && raw?.screenshot_width === frame.width && raw?.screenshot_height === frame.height,
        at, target, presentationFrame: { sequence, width: frame.width, height: frame.height, target: identity } });
      state.frames = state.frames.slice(-32);
      state.problem = null; state.waiting = false; state.targetClosed = false; changed();
      present(state);
    })).catch(error => { if (valid(state) && state.epoch === epoch) { state.problem = line(error); changed(); } });
  }
  async function capture(state) {
    if (!valid(state) || !state.source || !state.target || state.targetClosed) return;
    if (state.capture) return state.capture;
    // A capture asked for too soon is not dropped: a viewer that showed the last picture waits for this one (gugu asks
    // after each shown picture), so it runs once the interval has passed. Requests in between are one capture.
    const wait = Math.max(500, state.took) - (now() - state.lastAt);
    if (wait > 0) {
      state.later ??= setTimeout(() => { state.later = null; detached(() => capture(state)).catch(report); }, wait);
      return;
    }
    const target = { ...state.target }, epoch = state.epoch, caller = state.caller, owner = state.owner;
    const stopped = control?.stoppedFor(target.pid);
    if (stopped) { state.problem = line(stopped); clearPresentation(state); return; }
    const started = now();
    state.capture = (async () => {
      const signal = state.abort.signal;
      const before = await native.cursorState?.(owner, signal).catch(() => null) ?? null;
      const result = await tools.call('get_window_state', { pid: target.pid, window_id: target.window_id,
        include_screenshot: true, include_accessibility_tree: false, display_only: true, max_dimension: 1280 },
      { ...caller, signal, preview: true });
      const after = await native.cursorState?.(owner, signal).catch(() => null) ?? null;
      if (!valid(state) || state.epoch !== epoch || key(state.target) !== key(target)) return;
      const stopped = control?.stoppedFor(target.pid);
      if (stopped) { state.problem = line(stopped); clearPresentation(state); return; }
      if (result.isError || !imageOf(result)) throw new Error(result.content?.find(b => b.type === 'text')?.text ?? 'The window returned no picture.');
      const cursor = cursorOnWindow(before, after, result);
      state.covered = coveredIn(result);
      publish(state, result, cursor, epoch);
      await state.publishing;
    })().catch(async error => {
      // A driver words a refused read differently on each system; its window list says on all of them whether the window is there.
      const closed = await windowClosed(target, { ...caller, signal: state.abort.signal, preview: true });
      if (!valid(state) || state.epoch !== epoch) return;
      state.targetClosed = closed;
      state.problem = closed ? null : line(error);
      if (closed) { state.waiting = false; state.covered = false; }
      clearPresentation(state); changed();
    })
      .finally(() => { state.lastAt = now(); state.took = now() - started; state.capture = null; });
    return state.capture;
  }
  /**
   * Closed only when two lists were read and neither holds the window. The list for its process has every window layer
   * (macOS leaves floating windows out of the full list); the full list has a dialog another process shows for it.
   * A list that could not be read proves nothing.
   */
  async function windowClosed(target, caller) {
    try {
      for (const args of [{ pid: target.pid }, {}]) {
        const listed = await tools.call('list_windows', args, caller);
        const windows = listed.structuredContent?.windows;
        if (listed.isError || !Array.isArray(windows) || windows.some(window => window.window_id === target.window_id)) return false;
      }
      return true;
    } catch (error) { report(error); return false; }
  }
  // Puts this App's page beside the task, once per task (retried after a minute if the host refused).
  function reveal(session) {
    if (!showTaskPages || shown.has(session) || showing.has(session) || now() - (failedAt.get(session) ?? -Infinity) < 60_000) return;
    showing.add(session);
    try {
      void Promise.resolve(showTaskPages()).then(() => { shown.add(session); failedAt.delete(session); },
        error => { failedAt.set(session, now()); report(error); }).finally(() => showing.delete(session));
    } catch (error) { showing.delete(session); failedAt.set(session, now()); report(error); }
  }
  return {
    begin(caller, name, args) {
      // Asking what is open on this computer works no window: it is no task to show beside the conversation.
      if (disposed || name === 'list_windows' && !Object.keys(args).length) return () => {};
      const state = open(caller);
      const action = { tool: name, args: argsForDisplay(args), at: new Date(now()).toISOString(), status: 'running' };
      callActions.set(caller, action); actionIds.set(action, `action-${++nextAction}`);
      state.actions.push(action); state.actions = state.actions.slice(-30);
      if (args.pid === state.target?.pid && (args.window_id === undefined || args.window_id === state.target?.window_id)) {
        actionTargets.set(action, key(state.target)); present(state);
      } else clearPresentation(state);
      // One existing host-context read per action, not per frame. The native operation never waits for it.
      if (readContext) attempt(async () => {
        const { locale } = await readContext();
        if (typeof locale !== 'string' || !locale) throw new Error('The App context did not include a locale.');
        actionLocales.set(action, locale);
        present(state);
      });
      return result => {
        if (!valid(state)) return;
        if (result?.structuredContent?.code === 'needs_confirmation') state.actions = state.actions.filter(a => a !== action);
        else action.status = result?.isError === true ? 'failed' : 'done';
        present(state);
        // Missing macOS permission: the page beside the task is where the person sees what is missing and turns it on.
        if (result?.structuredContent?.code === 'os_permission') reveal(caller.session);
        changed();
      };
    },
    observed({ caller, owner, name, args, pid, windowId, result }) {
      const state = tasks.get(caller.session);
      if (!state || result.isError || !valid(state)) return;
      const raw = record(result.structuredContent) ? result.structuredContent : {};
      clearPresentation(state);
      // A new actual observation supersedes a live capture started earlier,
      // even when both pictures describe the same window.
      state.epoch++;
      state.input.invalidate();
      state.caller = { ...caller, signal: undefined, remainingMs: undefined };
      const returned = record(raw.target) ? raw.target : raw;
      const nextPid = positive(returned.pid) ? returned.pid : pid;
      const window = positive(nextPid) ? resolveComputerWindow(raw, { pid: nextPid, windowId }) : null;
      const nextWindow = isWindowId(returned.window_id) ? returned.window_id : window?.windowId ?? windowId;
      const samePid = nextPid === state.target?.pid;
      const target = positive(nextPid) ? { pid: nextPid,
        ...(isWindowId(nextWindow) ? { window_id: nextWindow } : samePid && state.target.window_id ? { window_id: state.target.window_id } : {}),
        ...((typeof raw.app_name === 'string' || typeof args.app === 'string') ? { app: raw.app_name ?? args.app } : samePid && state.target.app ? { app: state.target.app } : {}) } : null;
      if (target) {
        // A new window is not a failure: the page says, in its own language, that its picture is on the way.
        if (key(target) !== key(state.target)) { state.problem = null; state.waiting = true; state.covered = false; state.targetClosed = false; }
        state.target = target;
        const action = callActions.get(caller);
        if (action) actionTargets.set(action, key(target));
      }
      state.owner = owner;
      reveal(caller.session);
      // Only a get_window_state image is known to describe this exact window.
      // Crops/zoom/list output must not masquerade as a full target frame.
      if (name === 'get_window_state') state.covered = coveredIn(result);
      if (name === 'get_window_state' && state.target?.window_id && imageOf(result)) publish(state, result, null, state.epoch);
    },
    async read(session, { live = false } = {}) {
      let state = typeof session === 'string' ? tasks.get(session) : null;
      if (state && live) await detached(() => capture(state));
      if (state && !valid(state)) state = null;
      const target = state?.target ?? null;
      return { session: typeof session === 'string', actions: state?.actions ?? [], target,
        projection: state?.source?.id ?? null, frames: state?.frames ?? [],
        live: !!(state?.source && positive(target?.pid) && isWindowId(target?.window_id) && !state.targetClosed),
        paused: !!(target && control?.stoppedFor(target.pid)),
        targetRevision: state?.epoch ?? null,
        liveProblem: state?.problem ?? null,
        waiting: state?.waiting === true, covered: state?.covered === true, targetClosed: state?.targetClosed === true };
    },
    control(session, action, expected) {
      const state = tasks.get(session);
      if (!state || !valid(state) || !positive(state.target?.pid) || !control?.setTargetPaused) throw new Error('No observed application is available in this task.');
      if (expected?.projection !== state.source?.id || expected?.targetRevision !== state.epoch) throw new Error('The task picture or target changed. Refresh before controlling it.');
      state.input.invalidate();
      clearPresentation(state);
      const { target, caller } = state;
      const reason = control.setTargetPaused({ pid: target.pid, windowId: target.window_id, appName: target.app,
        sessionId: session, ...(caller.agent?.startsWith('user:') ? { agentId: caller.agent } : {}), callerName: caller.name, taskTitle: caller.taskTitle }, action === 'pause');
      state.problem = reason;
      changed();
      return { paused: !!reason, ...(reason ? { reason } : {}) };
    },
    dispose() { if (disposed) return; disposed = true; for (const state of [...tasks.values()]) close(state); background.emitDestroy(); },
  };
}

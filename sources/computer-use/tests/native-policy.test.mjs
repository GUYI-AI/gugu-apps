import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createComputerControl, createComputerTools, TOOLS, cuaEnvironment } from '../app/program/native-runtime.mjs';

const self = { pids: new Set([10]), names: new Set(['咕咕', 'gugu']) };
const caller = { agent: 'user:agent-a', session: 'session-a' };
function fixture(extra = {}) {
  const calls = [];
  const readPermissions = extra.permissions ?? (async () => ({ permissions: { accessibility: true, screen: true } }));
  const tools = createComputerTools({ platform: 'darwin', protectedHost: () => self, permissions: async () => ({ permissions: { accessibility: true, screen: true } }),
    cua: { callTool: async (name, args, options) => { if (name === 'check_permissions') { const state = await readPermissions(); return { structuredContent: { accessibility: state.permissions.accessibility, screen_recording: state.permissions.screen, source: 'cua_driver' } }; } calls.push({ name, args, options }); return { content: [{ type: 'image', mimeType: 'image/png', data: 'png-data' }], structuredContent: { snapshot_id: 'shot', pid: 44, window_id: 3 } }; } },
    specs: TOOLS.map(tool => ({ name: tool.cua, input_schema: { type: 'object', properties: { session: { type: 'string' }, pid: { type: 'number' } } } })), ...extra });
  return { tools, calls };
}
test('protected host, desktop input and injected owner cannot reach the driver', async () => {
  const { tools, calls } = fixture();
  for (const [tool, args] of [['click', { pid: 10, confirmed: true }], ['click', { scope: 'desktop', confirmed: true }], ['click', {}], ['run_steps', { pid: 10, steps: [{ click: {} }] }], ['click', { pid: 44, session: 'forged' }], ['click', { pid: 44, device: 'elsewhere' }]]) {
    assert.equal((await tools.call(tool, args, caller)).isError, true);
  }
  assert.equal(calls.length, 0);
});
test('foreground tool returns immediately for the agent to ask; explicit retry never forwards its confirmation flag', async () => {
  const { tools, calls } = fixture();
  for (const args of [{ pid: 44, delivery_mode: 'foreground' }, { pid: 44, foreground_fallback: true }, { pid: 44, delivery_mode: 'foreground', confirmed: 'true' }]) {
    const value = await tools.call('click', args, caller);
    assert.equal(value.structuredContent.code, 'needs_confirmation');
    assert(value.content[0].text.includes('AskUserQuestion'));
  }
  assert.equal(calls.length, 0);
  await tools.call('click', { pid: 44, delivery_mode: 'foreground', confirmed: true }, caller);
  assert.equal(calls.length, 1); assert(!('confirmed' in calls[0].args));
  await tools.call('click', { pid: 44 }, caller); assert.equal(calls.length, 2);
});
test('new tasks use independent native owners, and images remain image blocks', async () => {
  const { tools, calls } = fixture();
  const image = await tools.call('get_window_state', { pid: 44, window_id: 3 }, caller);
  await tools.call('get_window_state', { pid: 44, window_id: 3 }, { ...caller, session: 'session-b' });
  assert.notEqual(calls[0].args.session, calls[1].args.session);
  assert.equal(image.content[0].type, 'image');
  assert(tools.list().every(tool => !('session' in tool.inputSchema.properties)));
  assert.equal((await tools.call('click', { pid: 44 }, { agent: '', session: '' })).isError, true);
});
test('missing permissions and missing protected-host identity fail closed without prompting or dispatch', async () => {
  const denied = fixture({ permissions: async () => ({ permissions: { accessibility: false, screen: false } }) });
  assert.equal((await denied.tools.call('click', { pid: 44 }, caller)).structuredContent.code, 'os_permission');
  const message = (await denied.tools.call('click', { pid: 44 }, caller)).content[0].text;
  assert(message.includes('Accessibility and Screen Recording')); assert(message.includes('No permission prompt'));
  assert.equal(denied.calls.length, 0);
  const unknown = fixture({ protectedHost: () => ({ pids: new Set(), names: new Set() }) });
  assert.equal((await unknown.tools.call('click', { pid: 44 }, caller)).structuredContent.code, 'unavailable');
  assert.equal(unknown.calls.length, 0);
});
test('dispose aborts in-flight work and refuses later work; pausing one target leaves others running', () => {
  let shown = 0;
  const control = createComputerControl({ view: { show() { shown++; }, hide() {} } });
  const other = control.begin({ pid: 77 }); const active = control.begin({ pid: 44 });
  control.stop(); assert.equal(active.signal.aborted, true); assert.equal(other.signal.aborted, false);
  control.resume(); const continued = control.begin({ pid: 44 });
  control.dispose(); assert.equal(continued.signal.aborted, true); assert.equal(other.signal.aborted, true);
  assert('refused' in control.begin({ pid: 88 }));
  const final = shown; control.stop(); control.resume(); assert.equal(shown, final, 'late page commands cannot resurrect a disposed control');
  assert(control.stoppedFor(44));
});
test('the native environment keeps system variables and disables telemetry, updates and fast path', () => {
  const value = cuaEnvironment({ home: '/app-data/driver', source: { PATH: '/bin', HOME: '/person', OPENAI_API_KEY: 'secret', GUGU_MCP_TOKEN: 'secret', CUA_DRIVER_FAST_PATH: 'on' } });
  assert.equal(value.CUA_DRIVER_RS_HOME, '/app-data/driver'); assert.equal(value.CUA_DRIVER_RS_UPDATE_CHECK, 'false');
  assert.equal(value.CUA_DRIVER_RS_TELEMETRY_ENABLED, 'false'); assert.equal(value.CUA_DRIVER_FAST_PATH, 'off'); assert.equal(value.OPENAI_API_KEY, undefined); assert.equal(value.GUGU_MCP_TOKEN, undefined);
});

test('both batch step forms require explicit approval for foreground fallback', async () => {
  const { tools, calls } = fixture();
  for (const step of [{ tool: 'click', args: { pid: 44, foreground_fallback: true } }, { click: { pid: 44, foreground_fallback: true } }]) {
    const value = await tools.call('run_steps', { steps: [step] }, caller);
    assert.equal(value.structuredContent?.code, 'needs_confirmation');
    assert.equal(calls.length, 0, 'unapproved batch must not reach the native driver');
    await tools.call('run_steps', { steps: [step], confirmed: true }, caller);
    assert.equal(calls.pop().name, 'run_steps');
  }
});
test('screen-only denial blocks screenshot tools, while an accessibility-only window read remains available', async () => {
  const { tools, calls } = fixture({ permissions: async () => ({ permissions: { accessibility: true, screen: false } }) });
  for (const [name, args] of [['get_desktop_state', {}], ['zoom', { pid: 44 }], ['get_window_state', { pid: 44 }], ['verify_state', { pid: 44, include_screenshot: true }], ['run_steps', { steps: [{ click: { pid: 44 } }], observe: { include_screenshot: true } }]]) {
    const value = await tools.call(name, args, caller);
    assert.equal(value.structuredContent?.code, 'os_permission');
    assert.match(value.content[0].text, /Screen Recording permission is missing/);
    assert.doesNotMatch(value.content[0].text, /Accessibility permission is missing/);
  }
  assert.equal(calls.length, 0);
  await tools.call('get_window_state', { pid: 44, window_id: 3, include_screenshot: false }, caller);
  await tools.call('run_steps', { steps: [{ click: { pid: 44 } }], observe: {} }, caller);
  assert.equal(calls.length, 2);
});
test('human blockers settle promptly without any answer, callback or driver dispatch', async () => {
  const { tools, calls } = fixture();
  // There is deliberately no person-answering route. Any style of wait fails the deadline.
  const settled = await Promise.race([
    tools.call('bring_to_front', { pid: 44 }, caller),
    new Promise((_, reject) => setTimeout(() => reject(new Error('human blocker did not return immediately')), 300)),
  ]);
  assert.equal(settled.structuredContent.code, 'needs_confirmation');
  assert.equal(calls.length, 0);
});
test('revocation reaches the native call signal and terminates in-flight dispatch', async () => {
  const control = createComputerControl({ view: { show() {}, hide() {} } });
  let nativeSignal;
  let started;
  const ready = new Promise(resolve => { started = resolve; });
  const { tools } = fixture({ control, cua: { callTool(_name, _args, options) {
    if (_name === 'check_permissions') return Promise.resolve({ structuredContent: { accessibility: true, screen_recording: true } });
    nativeSignal = options.signal;
    started();
    return new Promise((_, reject) => {
      const abort = () => reject(new Error('native call cancelled'));
      if (nativeSignal.aborted) abort(); else nativeSignal.addEventListener('abort', abort, { once: true });
    });
  } } });
  const pending = tools.call('click', { pid: 44 }, caller);
  await ready;
  control.dispose();
  assert.equal((await pending).structuredContent.code, 'revoked');
  assert.equal(nativeSignal.aborted, true);
});

test('the native driver permission denial overrides a granted helper status', async () => {
  const probes = [], actions = [];
  const { tools } = fixture({ permissions: async () => ({ permissions: { accessibility: true, screen: true } }), cua: { async callTool(name, args, options) {
    if (name === 'check_permissions') { probes.push({ args, options }); return { structuredContent: { accessibility: true, screen_recording: false, source: 'cua_driver' } }; }
    actions.push(name); return { content: [], structuredContent: { ok: true } };
  } } });
  const result = await tools.call('get_desktop_state', {}, caller);
  assert.equal(result.structuredContent?.code, 'os_permission');
  assert.equal(actions.length, 0, 'helper grants must not authorize native screenshot dispatch');
  assert.equal(probes.length, 1);
  assert.equal(probes[0].args.prompt, false, 'agent path never raises permission dialogs');
});

for (const [name, args] of [
  ['get_window_state', { pid: 44, include_screenshot: false, screenshot_out_file: '/tmp/owned-shot.png' }],
  ['click', { pid: 44, debug_image_out: '/tmp/owned-debug.png' }],
]) {
  test(`screen-only denial blocks implicit file capture by ${name}`, async () => {
    const { tools, calls } = fixture({ permissions: async () => ({ permissions: { accessibility: true, screen: false } }) });
    const value = await tools.call(name, args, caller);
    assert.equal(value.structuredContent?.code, 'os_permission');
    assert.match(value.content[0].text, /Screen Recording permission is missing/);
    assert.equal(calls.length, 0, 'no screenshot or input reaches the driver');
  });
}
test('batch file captures also require screen permission in both step forms and end observation', async () => {
  const { tools, calls } = fixture({ permissions: async () => ({ permissions: { accessibility: true, screen: false } }) });
  for (const args of [
    { steps: [{ tool: 'click', args: { pid: 44, debug_image_out: '/tmp/debug.png' } }] },
    { steps: [{ click: { pid: 44, debug_image_out: '/tmp/debug.png' } }] },
    { steps: [{ click: { pid: 44 } }], observe: { include_screenshot: false, screenshot_out_file: '/tmp/observe.png' } },
  ]) assert.equal((await tools.call('run_steps', args, caller)).structuredContent?.code, 'os_permission');
  assert.equal(calls.length, 0);
});
test('Linux drives through its display; a machine with no screen says so without dispatch', async () => {
  const headless = fixture({ platform: 'linux', display: {} });
  const refused = await headless.tools.call('get_desktop_state', {}, caller);
  assert.equal(refused.structuredContent.code, 'unavailable');
  assert.match(refused.content[0].text, /no screen/);
  // A harness that shows only structuredContent (Codex) still gives the agent the reason, not a bare code.
  assert.equal(refused.structuredContent.message, refused.content[0].text);
  assert.equal(headless.calls.length, 0);
  const virtual = fixture({ platform: 'linux', display: { DISPLAY: ':97' } });
  assert.notEqual((await virtual.tools.call('get_desktop_state', {}, caller)).isError, true);
  assert.deepEqual(virtual.calls.map(call => call.name), ['get_desktop_state']);
});
test('a Gugu started over SSH uses its own account screen, never another user', async () => {
  const { linuxScreen } = await import('../app/program/native-runtime.mjs');
  const socket = uid => ({ uid, isSocket: () => true });
  const files = (entries) => ({
    readdirSync: dir => Object.keys(entries).filter(file => path.dirname(file) === dir).map(file => path.basename(file)),
    statSync: file => { if (!entries[file]) throw new Error('ENOENT'); return entries[file]; },
  });
  const path = await import('node:path');
  assert.deepEqual(linuxScreen({ DISPLAY: ':0' }, { uid: 7, fs: files({}) }), {});
  assert.deepEqual(linuxScreen({}, { uid: 7, fs: files({ '/tmp/.X11-unix/X0': socket(1), '/tmp/.X11-unix/X98': socket(7), '/run/user/7/bus': socket(7) }) }),
    { DISPLAY: ':98', DBUS_SESSION_BUS_ADDRESS: 'unix:path=/run/user/7/bus' });
  assert.deepEqual(linuxScreen({}, { uid: 7, fs: files({ '/tmp/.X11-unix/X0': socket(1), '/run/user/7/wayland-0': socket(7) }) }),
    { WAYLAND_DISPLAY: 'wayland-0', XDG_RUNTIME_DIR: '/run/user/7' });
  assert.deepEqual(linuxScreen({}, { uid: 7, fs: files({ '/tmp/.X11-unix/X0': socket(1) }) }), {});
});

test('locked system input is not exposed or forwarded, including within a batch', async () => {
  const specs = TOOLS.map(tool => ({ name: tool.cua, input_schema: {
    type: 'object', properties: { pid: { type: 'integer' }, locked_input: { type: 'boolean' }, ui_tree_revision: { type: 'integer' } },
  } }));
  const { tools, calls } = fixture({ specs });
  const type = tools.list().find(tool => tool.name === 'type_text');
  assert.equal(type.inputSchema.properties.locked_input, undefined);
  assert.equal(type.inputSchema.properties.ui_tree_revision.type, 'integer');
  for (const [name, args] of [
    ['type_text', { pid: 44, window_id: 3, text: 'test', locked_input: true }],
    ['run_steps', { steps: [{ type_text: { pid: 44, window_id: 3, text: 'test', locked_input: true } }] }],
    ['run_steps', { steps: [{ tool: 'press_key', args: { pid: 44, window_id: 3, key: 'Return', locked_input: true } }] }],
  ]) {
    assert.equal((await tools.call(name, { ...args, confirmed: true }, caller)).structuredContent.code, 'invalid_args');
  }
  assert.equal(calls.length, 0);
  await tools.call('type_text', { pid: 44, window_id: 3, text: 'test', ui_tree_revision: 1_789_876_543_210_000 }, caller);
  assert.equal(calls[0].args.ui_tree_revision, 1_789_876_543_210_000);
});

test('all three batch envelopes apply the same target, consent and permission checks', async () => {
  const { tools, calls } = fixture();
  const batch = { pid: 44, window_id: 3 };
  const forms = [
    args => ({ tool: 'click', args }),
    args => ({ tool: 'click', ...args }),
    args => ({ click: args }),
  ];
  for (const form of forms) {
    assert.equal((await tools.call('run_steps', { ...batch, steps: [form({ pid: 10 })], confirmed: true }, caller)).structuredContent.code, 'invalid_args');
    assert.equal((await tools.call('run_steps', { ...batch, steps: [form({ pid: '10' })], confirmed: true }, caller)).structuredContent.code, 'invalid_args');
    assert.equal((await tools.call('run_steps', { ...batch, steps: [form({ delivery_mode: 'foreground' })] }, caller)).structuredContent.code, 'needs_confirmation');
    assert.equal(calls.length, 0);
    const step = form({ pid: 44, window_id: 3, delivery_mode: 'foreground' });
    await tools.call('run_steps', { ...batch, steps: [step], confirmed: true }, caller);
    assert.deepEqual(calls.pop().args.steps, [step], 'validated form remains the actual wire form');
  }
  for (const step of [
    { tool: 'click', args: {}, pid: 10 },
    { click: {}, press_key: { key: 'Return' } },
    { tool: 'click', args: ['not an object'] },
    { wait_for: { app: 'gugu', name: 'fixture' } },
  ]) {
    assert.equal((await tools.call('run_steps', { ...batch, steps: [step] }, caller)).structuredContent.code, 'invalid_args');
  }
  assert.equal(calls.length, 0);
  const denied = fixture({ permissions: async () => ({ permissions: { accessibility: true, screen: false } }) });
  for (const form of forms) {
    const result = await denied.tools.call('run_steps', { ...batch, steps: [form({ screenshot_out_file: '/tmp/fixture.png' })] }, caller);
    assert.equal(result.structuredContent.code, 'os_permission');
  }
  assert.equal(denied.calls.length, 0);
});

test('stale native refusal rereads the exact window and supplies a new tree without replay', async () => {
  const calls = [];
  const fresh = { pid: 44, window_id: 3, snapshot_id: 's00000024', ui_tree_revision: 24 };
  const { tools } = fixture({ cua: { async callTool(name, args, options) {
    if (name === 'check_permissions') return { structuredContent: { accessibility: true, screen_recording: true } };
    calls.push({ name, args, lane: options.lane });
    if (name === 'get_window_state') return { structuredContent: fresh, content: [{ type: 'text', text: 'fresh tree: [3] Done' }] };
    return { isError: true, structuredContent: name === 'run_steps'
      ? { failed_step: 1, steps: [{ ok: true }, { ok: false, phase: 'action', message: 'click refused: the window\'s tree changed since ui_tree_revision 23 (now 24).' }] }
      : { refusal: { code: 'stale_revision', expected: 23 } } };
  } } });
  const click = { pid: 44, window_id: 3, element_index: 1, ui_tree_revision: 23 };
  for (const [name, args] of [['click', click], ['run_steps', { pid: 44, window_id: 3, steps: [{ click }, { click }] }]]) {
    calls.length = 0;
    const result = await tools.call(name, args, caller);
    assert.equal(result.isError, true, 'a read never converts a refused action into success');
    assert.deepEqual(result.structuredContent.fresh_window_state, fresh);
    assert.deepEqual(calls.map(call => call.name), [name, 'get_window_state']);
    assert.deepEqual(calls[1].args, { pid: 44, window_id: 3, include_screenshot: false, session: calls[0].args.session });
    assert.equal(calls[0].lane, calls[1].lane);
    assert.match(result.content.at(-1).text, /fresh tree/);
    if (name === 'run_steps') {
      assert.equal(result.structuredContent.failed_step, 1);
      assert.match(result.content[0].text, /do not replay/);
    }
  }
  calls.length = 0;
  const unknown = await tools.call('click', { element_token: 'unrecognized:1', ui_tree_revision: 23 }, caller);
  assert.equal(unknown.isError, true);
  assert.deepEqual(calls.map(call => call.name), ['click'], 'unproven token-only target cannot trigger another window read');
});

test('only individual supported actions accept a non-negative integer tree revision', async () => {
  const { tools, calls } = fixture();
  const click = { pid: 44, window_id: 3 };
  for (const [tool, args] of [
    ['click', { ...click, ui_tree_revision: -1 }],
    ['click', { ...click, ui_tree_revision: '23' }],
    ['move_cursor', { x: 1, y: 1, ui_tree_revision: 23 }],
    ['run_steps', { ...click, steps: [{ click: {} }], ui_tree_revision: 23 }],
    ['run_steps', { ...click, steps: [{ click: { ui_tree_revision: -1 } }] }],
    ['run_steps', { ...click, steps: [{ click: {}, timeout_ms: 10_001 }] }],
    ['run_steps', { ...click, steps: [{ click: {} }], observe: { ui_tree_revision: 23 } }],
  ]) {
    assert.equal((await tools.call(tool, args, caller)).structuredContent.code, 'invalid_args');
  }
  assert.equal(calls.length, 0);
  await tools.call('run_steps', { ...click, steps: [{ click: { ui_tree_revision: 0 } }], observe: true }, caller);
  assert.equal(calls[0].args.steps[0].click.ui_tree_revision, 0);
});

for (const ids of [[3, 4], [4, 4, 7], [3, undefined, 7]]) {
  test(`failed batch step refreshes only its own authorized window: ${JSON.stringify(ids)}`, async () => {
    const receipt = { ok: true, action: { delivery: 'background', effect: 'confirmed' } };
    const calls = [];
    const reports = [receipt, { ok: false, phase: 'action', code: 'stale_revision' }];
    const { tools } = fixture({ cua: { async callTool(name, args) {
      if (name === 'check_permissions') return { structuredContent: { accessibility: true, screen_recording: true } };
      calls.push({ name, args });
      if (name === 'run_steps') return { isError: true, structuredContent: { failed_step: 1, total: ids.length, executed: 2, steps: reports } };
      return { structuredContent: { pid: args.pid, window_id: args.window_id, ui_tree_revision: 24 } };
    } } });
    const steps = ids.map(window_id => ({ click: window_id === undefined
      ? { element_token: 'unresolved:1', ui_tree_revision: 23 }
      : { pid: 44, window_id, ui_tree_revision: 23 } }));
    const result = await tools.call('run_steps', { steps }, caller);
    assert.equal(result.isError, true);
    assert.deepEqual(result.structuredContent.steps, reports);
    assert.equal(result.structuredContent.executed, 2);
    assert.deepEqual(calls.map(call => [call.name, call.args.window_id]), ids[1] === undefined
      ? [['run_steps', undefined]]
      : [['run_steps', undefined], ['get_window_state', 4]]);
  });
}

for (const [label, defaultWindow, steps, receiptWindow, shouldRead] of [
  ['a verified wait changes the inherited window', 3, [
    { click: {} },
    { wait_for: { pid: 44, window_id: 4, name: 'Save' }, click: { ui_tree_revision: 23 } },
    { click: { pid: 44, window_id: 7 } },
  ], 4, true],
  ['an explicitly selected window remains the inherited window', 4, [
    { click: { pid: 44, window_id: 4 } },
    { click: { ui_tree_revision: 23 } },
  ], 4, true],
  ['a mismatched receipt cannot redirect recovery', 3, [
    { click: {} },
    { wait_for: { pid: 44, window_id: 4, name: 'Save' }, click: { ui_tree_revision: 23 } },
    { click: { pid: 44, window_id: 7 } },
  ], 7, false],
]) {
  test(`stale batch inheritance: ${label}`, async () => {
    const calls = [];
    const reports = [
      { index: 0, ok: true, action: { delivery: 'background', effect: 'confirmed' } },
      { index: 1, ok: false, phase: 'action', code: 'stale_revision', target: { window: { pid: 44, window_id: receiptWindow } } },
    ];
    const { tools } = fixture({ cua: { async callTool(name, args) {
      if (name === 'check_permissions') return { structuredContent: { accessibility: true, screen_recording: true } };
      calls.push([name, args.window_id]);
      if (name === 'run_steps') return { isError: true, structuredContent: { failed_step: 1, total: steps.length, executed: 2, steps: reports } };
      return { structuredContent: { pid: args.pid, window_id: args.window_id, ui_tree_revision: 24 } };
    } } });
    const result = await tools.call('run_steps', { pid: 44, window_id: defaultWindow, steps }, caller);
    assert.equal(result.isError, true);
    assert.deepEqual(result.structuredContent.steps, reports);
    assert.equal(result.structuredContent.executed, 2);
    assert.deepEqual(calls, shouldRead ? [['run_steps', defaultWindow], ['get_window_state', 4]] : [['run_steps', defaultWindow]]);
  });
}

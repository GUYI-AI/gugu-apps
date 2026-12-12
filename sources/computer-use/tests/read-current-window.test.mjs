import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createComputerTools, isWindowId, resolveComputerWindow } from '../app/program/native-runtime.mjs';

const specs = JSON.parse(readFileSync(new URL('../app/program/tool-specs.json', import.meta.url))).tools;
const caller = { agent: 'user:fixture-a', session: 'task-a' };
const failure = (code, message) => ({ isError: true, structuredContent: { code, message }, content: [{ type: 'text', text: message }] });

function fixture(platform = 'darwin') {
  const calls = [];
  const windows = new Map([[44, new Set([4, 3])], [55, new Set([7])]]);
  const tools = createComputerTools({
    platform, display: { WAYLAND_DISPLAY: 'test-wayland' },
    specs,
    protectedHost: () => ({ pids: new Set([10]), names: new Set(['gugu']) }),
    cua: { async callTool(name, args) {
      if (name === 'check_permissions') return { structuredContent: { accessibility: true, screen_recording: true } };
      calls.push([name, args]);
      if (name === 'list_windows') return { structuredContent: { windows: [...windows].flatMap(([pid, ids]) => [...ids].map(window_id => ({ pid, window_id, is_on_screen: true }))) } };
      const { pid, window_id } = args;
      if (!isWindowId(window_id)) return failure('invalid_args', 'The driver requires window_id.');
      if (!windows.get(pid)?.has(window_id)) return failure('window_id_not_found', 'That window no longer exists.');
      return { structuredContent: { pid, window_id, snapshot_id: 'fixture-window-' + window_id } };
    } },
  });
  return { tools, calls, windows };
}
const read = (f, args, who = caller) => f.tools.call('get_window_state', { include_screenshot: false, ...args }, who);

test('only the read schema makes window_id optional, still with pid required', () => {
  const { tools } = fixture();
  const schema = tools.list().find(tool => tool.name === 'get_window_state').inputSchema;
  assert.deepEqual(schema.required, ['pid']);
  assert.ok(schema.properties.window_id);
  for (const name of ['click', 'type_text']) {
    const expected = specs.find(tool => tool.name === name).input_schema.required ?? [];
    assert.deepEqual(tools.list().find(tool => tool.name === name).inputSchema.required, expected.filter(field => field !== 'session'));
  }
});

test('read follows the same task’s last exact window, not a list or the first sibling', async () => {
  const f = fixture();
  assert.equal((await read(f, { pid: 44, window_id: 3 })).structuredContent.window_id, 3);
  await f.tools.call('list_windows', { pid: 44 }, caller);
  assert.equal((await read(f, { pid: 44 })).structuredContent.window_id, 3);
  assert.equal(f.calls.at(-1)[1].window_id, 3);
  assert.equal((await read(f, { pid: 44, window_id: 4 })).structuredContent.window_id, 4);
  assert.equal((await read(f, { pid: 44 })).structuredContent.window_id, 4);
  assert.equal((await f.tools.call('click', { pid: 44, window_id: 3, x: 1, y: 2 }, caller)).isError, undefined);
  assert.equal((await read(f, { pid: 44 })).structuredContent.window_id, 3);
});

test('a closed current window never selects another open window in the same app', async () => {
  const f = fixture();
  await read(f, { pid: 44, window_id: 3 });
  f.windows.get(44).delete(3);
  const failed = await read(f, { pid: 44 });
  assert.equal(failed.structuredContent.code, 'window_id_not_found');
  assert.equal(f.calls.at(-1)[1].window_id, 3);
  assert.equal(f.calls.length, 2, 'one exact read; no enumeration or retry');
  assert.equal((await read(f, { pid: 44, window_id: 4 })).structuredContent.window_id, 4);
});

test('no successful target, another process, task, agent, or absent caller cannot reuse the window', async () => {
  const f = fixture();
  await f.tools.call('list_windows', { pid: 44 }, caller);
  assert.match((await read(f, { pid: 44 })).structuredContent.message, /no current window/i);
  await read(f, { pid: 44, window_id: 3 });
  const count = f.calls.length;
  for (const [args, who] of [[{ pid: 55 }, caller], [{ pid: 44 }, { ...caller, session: 'task-b' }], [{ pid: 44 }, { ...caller, agent: 'user:fixture-b' }]]) {
    assert.match((await read(f, args, who)).structuredContent.message, /no current window/i);
  }
  assert.equal((await read(f, { pid: 44 }, { agent: '', session: '' })).structuredContent.code, 'not_granted');
  assert.equal(f.calls.length, count, 'no driver window acquisition');
});

test('preview and human viewer reads do not become the agent’s current window', async () => {
  const f = fixture();
  await read(f, { pid: 44, window_id: 3 });
  await read(f, { pid: 44, window_id: 4, display_only: true }, { ...caller, preview: true });
  await read(f, { pid: 44, window_id: 4 }, { ...caller, humanViewer: 'the viewer' });
  assert.equal((await read(f, { pid: 44 })).structuredContent.window_id, 3);
});

test('screenshots written to disk, click, and type_text never get the read default', async () => {
  const f = fixture();
  await read(f, { pid: 44, window_id: 3 });
  const count = f.calls.length;
  assert.match((await read(f, { pid: 44, screenshot_out_file: '/fixture/not-written.png' })).structuredContent.message, /window_id/i);
  assert.equal(f.calls.length, count, 'disk output is not dispatched without an exact window');
  for (const [name, args] of [['click', { x: 1, y: 2 }], ['type_text', { text: 'fixture only' }]]) {
    assert.equal((await f.tools.call(name, { pid: 44, ...args }, caller)).isError, true);
    assert.equal(f.calls.at(-1)[1].window_id, undefined);
  }
  assert.equal((await read(f, { pid: 44, window_id: 3, screenshot_out_file: '/fixture/mock-output.png' })).isError, undefined);
  assert.equal(f.calls.at(-1)[1].screenshot_out_file, '/fixture/mock-output.png');
});

test('disposing the tool host releases its current-window records', async () => {
  const f = fixture();
  await read(f, { pid: 44, window_id: 3 });
  f.tools.dispose();
  assert.match((await read(f, { pid: 44 })).structuredContent.message, /no current window/i);
  assert.equal(f.calls.length, 1);
});

test('large Wayland window IDs remain the same decimal string into the next read and input', async () => {
  const f = fixture('linux');
  const id = '18446744073709551615';
  f.windows.get(44).add(id);
  const { structuredContent: state } = await read(f, { pid: 44, window_id: id });
  assert.equal(state.window_id, id);
  assert.equal((await read(f, { pid: 44 })).structuredContent.window_id, id);
  await f.tools.call('click', { pid: 44, window_id: id, element_token: state.snapshot_id + ':1' }, caller);
  assert.equal(f.calls.at(-1)[1].window_id, id);
  const bounds = { x: 1, y: 2, width: 300, height: 200 };
  assert.deepEqual(resolveComputerWindow({ windows: [{ pid: 44, window_id: id, is_on_screen: true, bounds }] },
    { pid: 44, windowId: id }), { windowId: id, bounds });
  assert.equal(isWindowId('18446744073709551616'), false);
  assert.equal(isWindowId(Number(id)), false);
});

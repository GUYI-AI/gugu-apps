import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCoveredCheck, createComputerTools, TOOLS, whollyCovered } from '../app/program/native-runtime.mjs';

const at = (x, y, width, height) => ({ x, y, width, height });
const win = (window_id, z_index, bounds, more = {}) => ({ window_id, z_index, bounds, pid: window_id, is_on_screen: true, ...more });
const target = win(1, 0, at(100, 100, 400, 300)), over = win(2, 1, at(0, 0, 900, 700));
const picture = { content: [{ type: 'image', data: 'x', mimeType: 'image/png' }], structuredContent: { window_id: 1 } };
function fixture({ windows = [target, over], platform = 'darwin', opacities = {} } = {}) {
  const f = { windows, opacities, asked: 0, warned: [], time: 0 };
  f.check = createCoveredCheck({ cua: { callTool: async (name, args) => { assert.equal(name, 'list_windows'); assert.deepEqual(args, { on_screen_only: true }); if (f.windows instanceof Error) throw f.windows; return { structuredContent: { windows: f.windows } }; } },
    platform, now: () => f.time, warn: error => f.warned.push(error),
    opacities: async () => { f.asked++; if (f.opacities instanceof Error) throw f.opacities; return f.windows.map(w => [w.window_id, f.opacities[w.window_id] ?? 1]); } });
  f.says = async () => { const result = await f.check(picture, 1); return result === picture ? null : result; };
  return f;
}

test('wholly covered means no point left in the open, by one window or by several together', () => {
  const it = at(100, 100, 400, 300);
  assert.equal(whollyCovered(it, []), false);
  assert.equal(whollyCovered(it, [it]), true);
  assert.equal(whollyCovered(it, [at(116, 100, 900, 300)]), false, 'an edge on the left still shows');
  assert.equal(whollyCovered(it, [at(0, 0, 300, 900), at(300, 0, 900, 900)]), true);
  assert.equal(whollyCovered(it, [at(0, 0, 300, 900), at(301, 0, 900, 900)]), false, 'a gap between the two');
  assert.equal(whollyCovered(it, [at(0, 0, 300, 250), at(250, 0, 900, 250), at(0, 250, 900, 900)]), true);
});
test('the result says so to whoever reads it, in its text and in its data, and keeps the picture', async () => {
  const said = await fixture().says();
  assert.match(said.content[0].text, /^Another window covers all of this window.*Do not click by it.*ask the person to uncover/);
  assert.equal(said.content[1], picture.content[0]);
  assert.deepEqual(said.structuredContent, { window_id: 1, covered_note: said.content[0].text });
});
test('says nothing while any of it shows, when it is in front, on another desktop, or not listed', async () => {
  for (const windows of [[target], [target, win(2, 1, at(104, 0, 900, 700))], [win(1, 5, target.bounds), over], [target, { ...over, is_on_screen: false }],
    [target, { ...over, on_current_space: false }], [target, { ...over, z_index: null }], [over]]) assert.equal(await fixture({ windows }).says(), null, JSON.stringify(windows));
});
test('a window that is not opaque does not cover on macOS, and its opacity is asked only when the places say covered', async () => {
  const f = fixture({ opacities: { 2: 0.999 } });
  assert.equal(await f.says(), null); assert.equal(f.asked, 1);
  f.windows = [target, over, win(3, 2, target.bounds)];
  assert.notEqual(await f.says(), null, 'an opaque one lies over it too'); assert.equal(f.asked, 2, 'a window not seen before is asked about');
  await f.says(); assert.equal(f.asked, 2, 'asked again within two seconds: known');
  f.time = 2_001; await f.says(); assert.equal(f.asked, 3);
  const open = fixture({ windows: [target] }); await open.says(); assert.equal(open.asked, 0);
  const linux = fixture({ platform: 'linux', opacities: { 2: 0.999 } });
  assert.notEqual(await linux.says(), null); assert.equal(linux.asked, 0);
});
test('a question the system does not answer leaves the picture as it is, and is logged', async () => {
  for (const extra of [{ windows: new Error('no list') }, { opacities: new Error('no answer') }]) { const f = fixture(extra); assert.equal(await f.says(), null); assert.equal(f.warned.length, 1); }
});
test('only a read of a window asks, with its picture or text; an action or a person’s own input does not', async () => {
  const asked = [];
  const tools = createComputerTools({ platform: 'darwin', protectedHost: () => ({ pids: new Set([10]), names: new Set(['gugu']) }),
    specs: TOOLS.map(tool => ({ name: tool.cua, input_schema: { type: 'object', properties: { session: { type: 'string' } } } })),
    covered: async (result, windowId) => { asked.push(windowId); return { ...result, structuredContent: { covered_note: 'covered' } }; },
    cua: { callTool: async name => name === 'check_permissions' ? { structuredContent: { accessibility: true, screen_recording: true } } : { content: [], structuredContent: {} } } });
  const who = { agent: 'agent-a', session: 'task-a' }, it = { pid: 44, window_id: 77 };
  assert.equal((await tools.call('get_window_state', it, who)).structuredContent.covered_note, 'covered');
  await tools.call('get_window_state', { ...it, include_screenshot: false }, who);
  await tools.call('get_window_state', it, { ...who, preview: true });
  assert.deepEqual(asked, [77, 77, 77]);
  await tools.call('click', { ...it, x: 1, y: 1 }, who);
  await tools.call('get_window_state', it, { ...who, humanViewer: 'viewer' });
  assert.equal(asked.length, 3);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createComputerProgram, createProgramNative } from '../app/program/program-core.mjs';
import { createComputerControl, driverNeedsDownload, prepareDriver, TOOLS } from '../app/program/native-runtime.mjs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { mach, tar } from './native-fixtures.mjs';
const taskA = '11111111-1111-4111-8111-111111111111', taskB = '22222222-2222-4222-8222-222222222222';
const agent = 'user:33333333-3333-4333-8333-333333333333';
const meta = session => ({ 'gugu/agent': agent, 'gugu/sessionId': session });
async function within(promise) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('The cancellation result did not arrive.')), 2_000); })]); }
  finally { clearTimeout(timer); }
}
function fixture(extra = {}) {
  const calls = [], settingsCalls = [];
  let disposals = 0;
  const native = { async callTool(name, args, options) { calls.push({ name, args, options }); return name === 'check_permissions' ? { structuredContent: { accessibility: true, screen_recording: true } } : { content: [{ type: 'image', mimeType: 'image/png', data: 'native-image' }] }; }, dispose() { disposals++; } };
  const program = createComputerProgram({ specs: TOOLS.map(tool => ({ name: tool.cua, input_schema: { type: 'object', properties: { session: { type: 'string' } } } })),
    native, platform: 'darwin', protectedHost: () => ({ pids: new Set([10]), names: new Set(['gugu']) }),
    settings: { async openSettings(...args) { settingsCalls.push(args); return { permissionGrantedByThisCall: false }; } }, ...extra });
  return { program, calls, settingsCalls, disposals: () => disposals };
}
test('a real driver download failure reaches the caller as one concrete reason without retry advice', async t => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'cu-program-download-'));
  const server = createServer((_request, response) => { response.writeHead(404); response.end(); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await rm(directory, { recursive: true, force: true }); });
  const release = { platform: 'darwin', arch: 'arm64', version: '0.36.0', url: `http://127.0.0.1:${server.address().port}/driver`, member: 'cua-driver', format: 'tar.gz', sha256: '0'.repeat(64) };
  const { native } = createProgramNative({ dataDir: directory, bundleDir: directory, settings: () => ({}),
    prepare: ({ signal }) => prepareDriver({ dataDir: directory, platform: 'darwin', arch: 'arm64', signal, releases: { 'darwin-arm64': release } }),
    client: () => { throw new Error('An unverified driver must not execute'); },
  });
  const { program } = fixture({ native }); t.after(() => program.dispose());
  const result = await program.call({ name: 'get_window_state', arguments: { pid: 44, window_id: 3 }, _meta: meta(taskA) });
  assert.equal(result.structuredContent.code, 'unavailable');
  assert.deepEqual(result.content, [{ type: 'text', text: 'Driver download from 127.0.0.1 returned HTTP 404.' }]);
  assert.doesNotMatch(result.content[0].text, /retry|reinstall/i);
});
/** The App over a real download, from a server that holds its answer until `serve()`. */
async function downloading(t, verify = async () => {}) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'cu-look-'));
  const archive = tar([{ name: 'cua-driver', bytes: mach() }]);
  let requests = 0, serve, asked;
  const served = new Promise(resolve => { serve = resolve; }), requested = new Promise(resolve => { asked = resolve; });
  const server = createServer(async (_request, response) => { requests++; asked(); await served; response.end(archive); });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const releases = { 'darwin-arm64': { platform: 'darwin', arch: 'arm64', version: '0.36.0', revision: 'test', url: `http://127.0.0.1:${server.address().port}/driver`,
    member: 'cua-driver', format: 'tar.gz', sha256: createHash('sha256').update(archive).digest('hex') } };
  const windows = [{ window_id: 3, pid: 44, title: 'Notes' }];
  const start = () => {
    const { native } = createProgramNative({ dataDir: directory, bundleDir: directory, platform: 'darwin', arch: 'arm64', settings: () => ({}),
      prepare: options => prepareDriver({ ...options, releases, verify }), needsDownload: options => driverNeedsDownload({ ...options, releases }),
      client: () => ({ async callTool(name) { return { content: [], structuredContent: name === 'check_permissions' ? { accessibility: true, screen_recording: true } : { windows } }; }, dispose() {} }) });
    const { program } = fixture({ native }); t.after(() => program.dispose());
    return (name, args = {}) => program.call({ name, arguments: args, _meta: meta(taskA) });
  };
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await rm(directory, { recursive: true, force: true }); });
  return { start, serve, requested, windows, requests: () => requests };
}
test('asking what is open never downloads the driver; opening a program does, once', { timeout: 10_000 }, async t => {
  const f = await downloading(t), call = f.start();
  const notYet = () => assert.rejects(call('list_windows'), /cannot be listed yet: .*Opening a program by name downloads it/);
  await notYet(); assert.equal(f.requests(), 0);
  const opened = call('launch_app', { name: 'Notes' });
  await f.requested;
  await notYet(); assert.equal(f.requests(), 1);
  f.serve();
  assert.deepEqual((await opened).structuredContent.windows, f.windows);
  assert.deepEqual((await call('list_windows')).structuredContent.windows, f.windows);
  // The program starts again with the driver already there: listing needs nothing first.
  assert.deepEqual((await f.start()('list_windows')).structuredContent.windows, f.windows);
  assert.equal(f.requests(), 1);
});
test('a driver that is there and does not start is a failure, not one still to download', { timeout: 10_000 }, async t => {
  const f = await downloading(t, async () => { throw new Error('Incorrect native driver version.'); }), call = f.start();
  f.serve();
  assert.equal((await call('launch_app', { name: 'Notes' })).isError, true);
  const listed = await call('list_windows');
  assert.equal(listed.isError, true); assert.equal(listed.structuredContent.code, 'unavailable');
  assert.doesNotMatch(listed.content[0].text, /not downloaded/);
});
test('the program connects App-owned Stop and disposal to its executing native call', { timeout: 3_000 }, async t => {
  const errors = [];
  const control = createComputerControl({
    onViewError(error) { errors.push(error); },
    view: { show() { throw new Error('Surface unavailable'); }, hide() {} },
  });
  let began, nativeSignal;
  const ready = new Promise(resolve => { began = resolve; });
  const { program } = fixture({ control, native: {
    async callTool(name, _args, options) {
      if (name === 'check_permissions') return { structuredContent: { accessibility: true, screen_recording: true } };
      nativeSignal = options.signal;
      began();
      return new Promise((resolve, reject) => options.signal.addEventListener('abort', () => reject(new Error('Native call stopped')), { once: true }));
    }, dispose() {},
  } });
  t.after(() => program.dispose());
  const pending = program.call({ name: 'click', arguments: { pid: 44 }, _meta: meta(taskA) });
  await within(ready);
  assert(errors.length > 0, 'the failed surface is reported without preventing native dispatch');
  control.stop();
  assert.equal(nativeSignal.aborted, true);
  assert.equal((await within(pending)).structuredContent.code, 'revoked');
  assert.equal((await program.call({ name: 'click', arguments: { pid: 44 }, _meta: meta(taskA) })).structuredContent.code, 'revoked');
  program.dispose();
  assert('refused' in control.begin({ pid: 77 }), 'program disposal closes its App controller too');
});
test('only gateway metadata selects a native owner; arguments cannot forge the caller', async () => {
  const { program, calls } = fixture();
  const forged = await program.call({ name: 'click', arguments: { pid: 44, agent, session: taskA } });
  assert.equal(forged.structuredContent.code, 'not_granted'); assert.equal(calls.length, 0);
  const image = await program.call({ name: 'get_window_state', arguments: { pid: 44, window_id: 3 }, _meta: meta(taskA) });
  await program.call({ name: 'get_window_state', arguments: { pid: 44, window_id: 3 }, _meta: meta(taskB) });
  assert.equal(image.content[0].type, 'image', 'native pictures must not become JSON text');
  assert.notEqual(calls[1].args.session, calls[3].args.session);
  assert(program.list().filter(tool => tool._meta.ui.visibility.includes('model')).every(tool => !tool.inputSchema.properties.session));
});
test('page permission status is the driver result; agents cannot call page controls or impersonate a page', async () => {
  const { program, calls, settingsCalls } = fixture();
  assert.equal((await program.call({ name: 'permissions_state', _meta: meta(taskA) })).structuredContent.code, 'not_granted');
  assert.equal((await program.call({ name: 'click', arguments: { pid: 44 }, _meta: { ...meta(taskA), 'gugu/caller': 'app' } })).structuredContent.code, 'not_granted');
  await program.call({ name: 'permissions_state', _meta: { 'gugu/caller': 'app' } });
  assert.deepEqual(calls[0].args, { prompt: false });
  await program.call({ name: 'open_system_settings', arguments: { permission: 'screen' }, _meta: { 'gugu/caller': 'app' } });
  // The person's click asks macOS through the running driver first (system request, Gugu listed), then opens the pane.
  assert.deepEqual(calls.at(-1).args, { prompt: true });
  assert.equal(settingsCalls[0][0], 'screen');
  const askedByPerson = calls.length;
  assert.equal((await program.call({ name: 'open_system_settings', arguments: { permission: 'screen' }, _meta: { ...meta(taskA), 'gugu/caller': 'app' } })).structuredContent.code, 'not_granted');
  assert.equal(settingsCalls.length, 1, 'an agent working a page cannot open settings as the person');
  assert.equal(calls.length, askedByPerson, 'nor make macOS ask for permission');
  assert.equal((await program.call({ name: 'open_system_settings', arguments: { permission: 'screen', session: taskB }, _meta: { 'gugu/caller': 'app' } })).structuredContent.code, 'invalid_args');
});
test('single-call cancellation does not cancel another task; disposal aborts all calls and refuses new work', { timeout: 6_000 }, async t => {
  const active = new Map(); let closed = 0;
  const { program } = fixture({ native: { async callTool(name, args, options) {
    if (name === 'check_permissions') return { structuredContent: { accessibility: true, screen_recording: true } };
    return new Promise((resolve, reject) => { active.set(args.pid, { resolve, signal: options.signal }); options.signal.addEventListener('abort', () => reject(new Error('cancelled')), { once: true }); });
  }, dispose() { closed++; } } });
  t.after(() => program.dispose());
  const stop = new AbortController();
  const a = program.call({ name: 'click', arguments: { pid: 44 }, _meta: meta(taskA) }, { signal: stop.signal });
  const b = program.call({ name: 'click', arguments: { pid: 77 }, _meta: meta(taskB) });
  const deadline = Date.now() + 2_000;
  while (active.size < 2 && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(active.size, 2, 'both calls must reach native execution');
  stop.abort(); assert.equal((await within(a)).structuredContent.code, 'cancelled'); assert.equal(active.get(77).signal.aborted, false);
  program.dispose(); assert.equal((await within(b)).structuredContent.code, 'cancelled');
  assert.equal(closed, 1); program.dispose(); assert.equal(closed, 1);
  assert.equal((await program.call({ name: 'click', arguments: { pid: 44 }, _meta: meta(taskA) })).structuredContent.code, 'revoked');
});
test('consent blockers return without preparing a native driver or waiting for a person', async () => {
  const { program, calls } = fixture();
  const result = await Promise.race([program.call({ name: 'click', arguments: { pid: 44, delivery_mode: 'foreground' }, _meta: meta(taskA) }), new Promise((_, reject) => setTimeout(() => reject(new Error('blocked waiting for a person')), 300))]);
  assert.equal(result.structuredContent.code, 'needs_confirmation'); assert.equal(calls.length, 0);
});
test('a cancelled preparation cannot create a late client after program disposal', async () => {
  let finish, created = 0;
  const gate = new Promise(resolve => { finish = resolve; });
  const { native } = createProgramNative({ dataDir: '/test/app-data', bundleDir: '/test/bundle', platform: 'darwin', arch: 'arm64',
    prepare: async () => { await gate; return { binary: '/driver', revision: 'test' }; }, client: () => { created++; return {}; }, settings: () => ({}) });
  const rejected = assert.rejects(native.callTool('list_apps', {}), /stopped/);
  native.dispose(); finish(); await rejected; assert.equal(created, 0);
});

test('one caller cancelling native preparation does not own another caller’s initialization', async () => {
  let finish, created = 0;
  const gate = new Promise(resolve => { finish = resolve; });
  const { native } = createProgramNative({ dataDir: '/test/app-data', bundleDir: '/test/bundle', platform: 'darwin', arch: 'arm64',
    prepare: ({ signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('caller cancelled')), { once: true });
      gate.then(() => resolve({ binary: '/driver', revision: 'test' }));
    }), settings: () => ({}), client: () => { created++; return { async callTool() { return { content: [], structuredContent: { ok: true } }; }, dispose() {} }; } });
  const stop = new AbortController();
  const a = assert.rejects(native.callTool('list_apps', {}, { signal: stop.signal }), /cancelled/);
  const b = native.callTool('list_apps', {});
  stop.abort(); finish(); await a;
  assert.equal((await b).structuredContent.ok, true); assert.equal(created, 1); native.dispose();
});

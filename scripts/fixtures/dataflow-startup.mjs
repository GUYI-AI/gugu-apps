import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

// Use the exact source SFC that the package's upstream rebuild compiles.
// Run with the upstream component after applying this revision's frontend.patch.
const appPath = process.env.DATAFLOW_TEST_APP_VUE;
const launcher = new URL('../../sources/dataflow/run-dataflow', import.meta.url);
assert.ok(appPath, 'Set DATAFLOW_TEST_APP_VUE to the patched upstream frontend/src/App.vue');
const sfc = readFileSync(appPath, 'utf8');
const script = sfc.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace(/^import .*$/gm, '').replace('export default', 'component =');
function run(locale, response) {
  const env = { mapActions: () => ({}), useAppConfig: undefined, useTheme: undefined,
    // The client's language decides, not the browser engine's.
    navigator: { language: 'fr-FR' }, window: { gugu: { getContext: async () => ({ locale }) } } };
  vm.createContext(env);
  vm.runInContext(script, env);
  const calls = []; let handled;
  const state = {
    ...env.component.data(),
    reviseLanguage: value => calls.push(['language', value]),
    reviseTheme: value => calls.push(['theme', value]),
    $api: { preferences: { get_preferences_api_v1_preferences__get() {
      calls.push('preferences');
      return { then(onFulfilled, onRejected) {
        const result = Promise.resolve().then(response).then(onFulfilled, onRejected);
        // Baseline discards this promise. Observe its failure without making
        // that rejection crash the compatibility fixture itself.
        handled = result.catch(() => {});
        return result;
      } };
    } } },
  };
  // Old code has no catch and returns void. Let the test observe that without
  // reporting an asynchronous process-global unhandled error.
  const method = env.component.methods.getConfig;
  const result = method.call(state);
  return { state, calls, result: result ?? handled };
}
const tmp = mkdtempSync(join(tmpdir(), 'df-startup-test-'));
try {
  const processFailure = spawnSync('/bin/sh', [launcher.pathname], {
    env: { HOME: tmp, PATH: '/usr/bin:/bin' }, encoding: 'utf8',
  });
  test('fresh computer: real launcher hint reaches the first screen and gives action', async () => {
    assert.equal(processFailure.status, 1);
    assert.equal(processFailure.stdout, '');
    assert.match(processFailure.stderr, /DataFlow Python runtime is missing/);
    for (const [locale, headline] of [['zh-CN', '缺少 DataFlow 的 Python 运行环境'], ['en-US', 'The DataFlow Python runtime is missing']]) {
      const { state, calls, result } = run(locale, () => { throw new Error(
        'extension dataflow: program dataflow did not start: ' + processFailure.stderr.trim() + ' (Connection closed)'
      ); });
      await result;
      assert.equal(state.startupFailure?.title, headline, 'the existing startup error must render an install hint');
      assert.ok(sfc.includes('v-if="startupFailure"') && sfc.includes('role="alert"'));
      assert.match(state.startupFailure.action, /Python 3\.12/);
      assert.match(state.startupFailure.action, /\buv\b/);
      assert.equal(state.startupFailure.command, `sh "${new URL('setup-runtime.sh', launcher).pathname}"`,
        'the notice gives the command with the path on this computer');
      assert.deepEqual(calls, ['preferences']);
    }
  });
  test('a different rejection is visible, not misdiagnosed or raw stderr', async () => {
    const { state, calls, result } = run('en-US', () => { throw new Error('Permission refused: PRIVATE-FIXTURE'); });
    await result;
    assert.match(state.startupFailure?.title ?? '', /could not start/);
    assert.doesNotMatch(JSON.stringify(state.startupFailure), /PRIVATE-FIXTURE|Python runtime is missing/);
    assert.deepEqual(calls, ['preferences']);
  });
  test('a slow start waits for preferences before mounting the canvas', async () => {
    const responses = [{ code: 202 }, { code: 202 }, { code: 200, data: { theme: 'light' } }];
    const { state, calls, result } = run('en-US', () => responses.shift());
    assert.equal(state.ready, false);
    assert.ok(sfc.includes('v-else-if="!ready"') && sfc.includes('<router-view v-else'));
    await result;
    assert.equal(state.ready, true);
    assert.equal(state.startupFailure, null);
    assert.deepEqual(calls, ['preferences', 'preferences', 'preferences', ['theme', 'light']]);
  });
  test('a failed import after a pending response leaves the canvas closed', async () => {
    let attempt = 0;
    const { state, result } = run('en-US', () => {
      if (++attempt === 1) return { code: 202 };
      throw new Error('import failed');
    });
    await result;
    assert.equal(state.ready, false);
    assert.match(state.startupFailure.title, /could not start/);
  });
  test('healthy runtime applies preferences without a notice or extra request', async () => {
    const { state, calls, result } = run('en-US', () => ({ code: 200, data: { language: 'en', theme: 'dark' } }));
    await result;
    assert.equal(state.startupFailure ?? null, null);
    assert.deepEqual(calls, ['preferences', ['language', 'en'], ['theme', 'dark']]);
  });
} finally {
  rmSync(tmp, { recursive: true });
}

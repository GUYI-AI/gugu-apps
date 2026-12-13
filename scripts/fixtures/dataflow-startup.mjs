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
function run(locale, response, mount = false) {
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
  if (mount) {
    let context, pending;
    env.window.gugu.onContextChanged = (listen) => {
      context = listen;
      return () => { context = undefined; };
    };
    state.getConfig = (event) => { pending = method.call(state, event); return pending; };
    state.i18nInit = state.timerInit = state.clearTimer = () => {};
    env.component.mounted.call(state);
    return {
      state, calls, result: pending, notify: (layout) => context?.({ layout }), settled: () => pending,
      unmount: () => env.component.beforeUnmount.call(state), subscribed: () => Boolean(context),
    };
  }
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
  test('the retained market page retries only failed starts on a hidden-to-visible transition', async () => {
    const retry = Promise.withResolvers();
    let attempt = 0;
    const env = run('en-US', () => {
      if (++attempt === 1) throw new Error(processFailure.stderr.trim());
      return retry.promise;
    }, true);
    await env.result;
    assert.ok(env.state.startupFailure.command);
    env.notify({ visible: true });
    env.notify({ visible: true, width: 405 });
    assert.equal(env.calls.length, 1);
    env.notify({ visible: false });
    env.notify(undefined);
    env.notify({ visible: true });
    assert.equal(env.state.startupFailure, null);
    assert.equal(env.state.ready, false);
    env.notify({ visible: false });
    env.notify({ visible: true });
    assert.equal(env.calls.length, 2, 'do not start a second request during initialization');
    retry.resolve({ code: 200, data: {} });
    await env.settled();
    assert.equal(env.state.ready, true);
    env.notify({ visible: false });
    env.notify({ visible: true });
    assert.equal(env.calls.length, 2, 'a working canvas keeps its state');
    env.unmount();
    assert.equal(env.subscribed(), false);
  });
  test('the hint returns when setup is still missing and the following reopen recovers', async () => {
    let installed = false;
    const env = run('zh-CN', () => {
      if (!installed) throw new Error(processFailure.stderr.trim());
      return { code: 200, data: {} };
    }, true);
    await env.result;
    for (installed of [false, true]) {
      env.notify({ visible: false });
      env.notify({ visible: true });
      await env.settled();
      assert.equal(env.state.ready, installed);
      assert.equal(Boolean(env.state.startupFailure?.command), !installed);
    }
    assert.equal(env.calls.length, 3);
    env.unmount();
  });
  test('32 visibility pairs after immediate failures cannot exhaust manual retry', async () => {
    let installed = false;
    const env = run('en-US', () => {
      if (!installed) throw new Error(processFailure.stderr.trim());
      return { code: 200, data: {} };
    }, true);
    await env.result;
    for (let i = 0; i < 32; i++) {
      env.notify({ visible: false });
      env.notify({ visible: true });
      // Settle even a fast rejection before the next pair, so this checks the cap, not just the in-flight guard.
      await env.settled();
    }
    assert.equal(env.calls.length, 3, 'one initial request plus two automatic retries');
    assert.equal(env.state.startupFailure.retry, 'Retry');
    assert.match(sfc, /<button type="button"[^>]*@click="getConfig"/);
    env.state.getConfig();
    await env.settled();
    assert.equal(env.calls.length, 4);
    env.notify({ visible: false });
    env.notify({ visible: true });
    await env.settled();
    assert.equal(env.calls.length, 4, 'a failed manual retry does not rearm automatic retries');
    installed = true;
    env.state.getConfig();
    await env.settled();
    assert.equal(env.state.ready, true);
    assert.equal(env.state.startupFailure, null);
    for (let i = 0; i < 100; i++) {
      env.notify({ visible: false });
      env.notify({ visible: true });
    }
    assert.equal(env.calls.length, 5);
    env.unmount();
  });
  test('the second click 92 ms after an immediate failure is still part of one retry', async () => {
    const env = run('en-US', () => { throw new Error(processFailure.stderr.trim()); }, true);
    await env.result;
    await env.state.getConfig({ detail: 1, timeStamp: 1000 });
    assert.ok(env.state.startupFailure);
    assert.equal(env.state.starting, false);
    assert.equal(env.calls.length, 2);
    await env.state.getConfig({ detail: 2, timeStamp: 1092 });
    assert.equal(env.calls.length, 2, 'initial load and one manual retry');
    env.unmount();
  });
  test('two separate single clicks and a keyboard activation each retry', async () => {
    const env = run('en-US', () => { throw new Error(processFailure.stderr.trim()); }, true);
    await env.result;
    await env.state.getConfig({ detail: 1, timeStamp: 1000 });
    assert.equal(env.calls.length, 2);
    await env.state.getConfig({ detail: 1, timeStamp: 2000 });
    assert.equal(env.calls.length, 3);
    await env.state.getConfig({ detail: 0, timeStamp: 2092 });
    assert.equal(env.calls.length, 4);
    env.unmount();
  });
  test('manual retry keeps the button disabled until settled and leaves automatic retries available', async () => {
    const retry = Promise.withResolvers();
    let attempt = 0;
    const env = run('zh-CN', () => {
      if (++attempt === 2) return retry.promise;
      throw new Error(processFailure.stderr.trim());
    }, true);
    await env.result;
    const notice = env.state.startupFailure;
    const pending = env.state.getConfig({ detail: 1 });
    assert.equal(env.state.starting, true);
    assert.equal(env.state.startupFailure, notice);
    assert.match(sfc, /<button type="button"[^>]*:disabled="starting"/);
    await env.state.getConfig({ detail: 1 });
    env.notify({ visible: false });
    env.notify({ visible: true });
    assert.equal(env.calls.length, 2);
    retry.reject(new Error(processFailure.stderr.trim()));
    await pending;
    assert.equal(env.state.starting, false);
    for (let i = 0; i < 3; i++) {
      env.notify({ visible: false });
      env.notify({ visible: true });
      await env.settled();
    }
    assert.equal(env.calls.length, 4, 'an in-flight manual retry did not consume the two automatic attempts');
    env.unmount();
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

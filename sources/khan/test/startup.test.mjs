import { test } from 'node:test';
import assert from 'node:assert/strict';

for (const [label, readWatch, broken] of [
  ['not set up yet', () => null, false],
  ['unreadable file', () => { throw new Error('synthetic private file read detail'); }, true],
  ['malformed JSON', () => 'synthetic private malformed JSON', true],
  ['JSON null', () => 'null', true],
]) {
  test(`packaged watch page starts when watch settings are ${label}`, async () => {
    const config = { addEventListener() {} };
    const graph = {};
    const summary = {};
    const list = {};
    const selectors = { '#config': config, '#graph': graph, '#summary': summary, '#watch-list': list };
    const seen = [];
    const errors = [];
    const globals = {
      window: { gugu: {
        async getContext() { return { locale: 'zh-CN' }; }, onContextChanged() {},
        async readData(name) {
          if (name !== 'watch.json') return null;
          seen.push('read');
          return readWatch();
        },
        async listAgents(options) {
          assert.deepEqual(options, { report: true });
          seen.push('list');
          return { agents: [], unreached: [] };
        },
        reportError(message) { errors.push(message); },
      } },
      document: {
        documentElement: {}, querySelectorAll: () => [],
        addEventListener() {},
        querySelector(name) { assert.ok(name in selectors, name); return selectors[name]; },
      },
      setInterval(_fn, delay) { assert.equal(delay, 60_000); seen.push('refresh'); },
    };
    const saved = Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
    try {
      Object.assign(globalThis, globals);
      await import(new URL(`../app/main.js?fixture=${encodeURIComponent(label)}`, import.meta.url));
    } finally {
      for (const [key, descriptor] of saved) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete globalThis[key];
      }
    }
    assert.deepEqual(seen, ['read', 'list', 'refresh']);
    assert.equal(config.readOnly, true);
    assert.match(graph.innerHTML, /<gugu-empty[^>]*>/);
    assert.equal(summary.textContent, '0 条关注 · 0 个智能体');
    assert.equal(errors.length, broken ? 1 : 0);
    if (broken) {
      assert.match(errors[0], /默认规则/);
      assert.doesNotMatch(errors[0], /synthetic private/);
    }
  });
}

test('the packaged background waits for the first timer to open a saved rules file', async () => {
  let beat, changed, opens = 0;
  const data = {
    'watch.json': JSON.stringify({ since: 1, notify: 'user:a', rulesFile: { id: 'fleet' } }),
    'state.json': JSON.stringify({ watchSince: 1, sent: [{ rule: 'previous' }] }),
  };
  const originalInterval = globalThis.setInterval;
  const originalWindow = globalThis.window;
  try {
    globalThis.window = { gugu: {
      readData: async (key) => data[key] ?? null,
      writeData: async (key, raw) => { data[key] = raw; },
      onAgentsChanged: (callback) => { changed = callback; },
      files: { async open() {
        opens++;
        return { type: 'text', text: 'every 30s', onChange() {} };
      } },
      listAgents: async () => ({ agents: [], unreached: [] }),
      reportError: assert.fail,
    } };
    globalThis.setInterval = (cb, ms) => { assert.equal(ms, 10000); beat = cb; };
    await import('../app/background.js?boot');
    await changed([]);
    assert.equal(opens, 0);
    await beat();
    assert.equal(opens, 1);
    assert.equal(JSON.parse(data['state.json']).sent[0].rule, 'previous');
    assert.ok(JSON.parse(data['state.json']).lastTick.at);
  } finally {
    globalThis.setInterval = originalInterval;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});

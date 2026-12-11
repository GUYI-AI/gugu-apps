import { test } from 'node:test';
import assert from 'node:assert/strict';

for (const [label, readWatch, broken] of [
  ['not set up yet', () => null, false],
  ['unreadable file', () => { throw new Error('synthetic private file read detail'); }, true],
  ['malformed JSON', () => 'synthetic private malformed JSON', true],
  ['JSON null', () => 'null', true],
]) {
  test(`packaged board starts when watch settings are ${label}`, async () => {
    const config = { addEventListener() {} };
    const board = {};
    const summary = {};
    const selectors = { '#config': config, '#board': board, '#summary': summary };
    const seen = [];
    const errors = [];
    const globals = {
      window: { gugu: {
        async readData(name) {
          assert.equal(name, 'watch.json');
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
    assert.match(board.innerHTML, /<gugu-empty[^>]*>/);
    assert.match(summary.textContent, /0 个 agent/);
    assert.equal(errors.length, broken ? 1 : 0);
    if (broken) {
      assert.match(errors[0], /默认规则/);
      assert.doesNotMatch(errors[0], /synthetic private/);
    }
  });
}

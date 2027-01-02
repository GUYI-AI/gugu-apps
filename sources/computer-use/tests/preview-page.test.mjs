import { test } from 'node:test';
import assert from 'node:assert/strict';

// Only what the page touches while it starts and applies a state.
const element = () => {
  const children = new Map();
  return { hidden: false, textContent: '', style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} },
    append() {}, replaceChildren() {}, setAttribute() {}, addEventListener() {},
    querySelector(selector) { if (!children.has(selector)) children.set(selector, element()); return children.get(selector); } };
};

test('a task opened on an already closed window shows that it closed, never its last picture', async () => {
  const ids = new Map();
  const $ = id => { if (!ids.has(id)) ids.set(id, element()); return ids.get(id); };
  globalThis.document = { visibilityState: 'visible', body: element(), getElementById: $, createElement: element, addEventListener() {} };
  globalThis.ResizeObserver = class { observe() {} };
  let mounts = 0;
  globalThis.window = { gugu: {
    async getContext() { return { locale: 'zh-CN', workspace: { sessionId: 's', deviceId: 'd' }, layout: { visible: true } }; },
    onContextChanged() {}, onProgramNotification() {},
    projection: { async mount() { mounts++; return { async close() {} }; } },
    async callProgram() { return { structuredContent: { session: true, actions: [], target: { pid: 1, window_id: 2 }, projection: 'p',
      frames: [], live: false, paused: false, targetRevision: 1, liveProblem: null, waiting: false, covered: false, targetClosed: true } }; },
  } };
  await import('../app/preview.js');
  for (let i = 0; i < 10; i++) await new Promise(setImmediate);
  assert.equal(mounts, 1);
  assert.equal($('what').textContent, '窗口已关闭');
  assert.equal($('view').hidden, true);
  assert.equal($('empty').hidden, true);
});

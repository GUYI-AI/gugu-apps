import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laneVars, fmtMinutes, VARIABLES } from '../src/rules.js';

test('elapsed minutes use the newer observation, preserving missing and zero values for CEL', () => {
  const now = Date.UTC(2026, 11, 15, 12);
  const ago = (seconds) => new Date(now - seconds * 1000).toISOString();
  const age = (lastActionAt, updatedAt) =>
    laneVars({ presentation: { tone: 'idle', label: 'idle' }, lastActionAt, updatedAt }, [], now).idle_minutes;
  assert.equal(age(ago(59), ago(600)), 0);
  assert.equal(age(ago(600), ago(60)), 1);
  assert.equal(age(null, ago(160)), 2);
  assert.equal(age(ago(217), null), 3);
  assert.equal(age(null, 'unavailable'), undefined);
  assert.deepEqual([undefined, 1, 60, 61, 1440].map((v) => fmtMinutes(v)), ['—', '1 分钟', '1 小时', '1 小时 1 分钟', '1 天']);
});

test('the packaged board labels all columns and keeps watch ids out of visible text', async (t) => {
  const cols = Object.keys(VARIABLES).filter((key) => !key.startsWith('count.'));
  const config = { text: 'columns ' + cols.join(' '), onChange() {} };
  const elements = { '#config': { addEventListener() {} }, '#board': {}, '#summary': {}, '#watch-list': {}, '#rules': {}, '#watches': {}, '#result': {} };
  const sub = { id: 'w0123456789abcdef', revision: 'version-1', by: 'user:a', target: 'user:b', to: 'user:a',
    titles: { by: '编辑', target: '核对', to: '编辑' }, level: 'everything', stuckMinutes: 15 };
  let click, change;
  const original = ['window', 'document', 'setInterval'].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  t.after(() => { for (const [name, descriptor] of original) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  } });
  globalThis.window = { gugu: {
    async getContext() { return { locale: 'zh-CN' }; }, onContextChanged(fn) { change = fn; },
    readData: async (name) => JSON.stringify({ 'watch.json': { rulesFile: {} }, 'subscriptions.json': [sub] }[name] ?? {}),
    files: { open: async () => config }, bind: { text() {} }, reportError: assert.fail,
    listAgents: async () => ({ unreached: [], agents: [0, 3, null].map((minutes) => ({
      title: '核对', presentation: { tone: 'idle', label: 'idle' },
      updatedAt: minutes == null ? null : new Date(Date.now() - minutes * 60000).toISOString(),
    })) }),
  } };
  globalThis.document = {
    documentElement: {},
    querySelector: (s) => elements[s], querySelectorAll: () => [],
    addEventListener: (name, handler) => { if (name === 'click') click = handler; },
  };
  globalThis.setInterval = () => 0;
  await import('../app/main.js?labels');
  const board = elements['#board'].innerHTML;
  const headings = [...board.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map((m) => m[1]);
  assert.equal(headings.length, cols.length);
  assert.ok(headings.every((h) => /[一-龥]/.test(h)));
  assert.deepEqual(['title', 'state_label', 'idle_minutes', 'pending'].map((key) => headings[cols.indexOf(key)]),
    ['智能体', '状态', '距上次活动', '待审批']);
  assert.match(board, />刚刚</);
  assert.match(board, />3 分钟</);
  assert.match(board, /class="dim">—</);
  await click({ target: { closest: () => ({ dataset: { view: 'watches' } }) } });
  const list = elements['#watch-list'].innerHTML;
  assert.match(list, /核对 → 编辑/);
  assert.ok(list.includes('data-stop="' + sub.id + '"'));
  assert.ok(!list.replace(/<[^>]*>/g, '').includes(sub.id));
  await change({ locale: 'en-US' });
  assert.equal(document.documentElement.lang, 'en-US');
  assert.match(elements['#board'].innerHTML, />Pending approvals</);
  assert.match(elements['#board'].innerHTML, />3 min</);
  assert.match(elements['#board'].innerHTML, />Idle</);
  assert.match(elements['#watch-list'].innerHTML, /Stop watching/);
  assert.match(elements['#watch-list'].innerHTML, /核对 → 编辑/);
  await change({ locale: 'zh-CN' });
  assert.match(elements['#watch-list'].innerHTML, /取消关注/);
});

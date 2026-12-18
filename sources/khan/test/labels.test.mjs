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

test('the packaged watch graph draws each pair once, live states, and keeps watch ids out of visible text', async (t) => {
  const elements = { '#config': { addEventListener() {} }, '#graph': {}, '#summary': {}, '#watch-list': {}, '#rules': { hidden: true }, '#watches': {}, '#result': {} };
  const watch = (id, by, target, to, level, titles) => ({ id, revision: 'r-' + id, by, target, to, titles, level, stuckMinutes: 15 });
  const subs = [
    watch('w0123456789abcdef', 'user:a', 'user:b', 'user:a', 'everything', { by: '编辑', target: '核对', to: '编辑' }),
    watch('w1123456789abcdef', 'user:c', 'user:b', 'user:a', 'trouble', { by: '排版', target: '核对', to: '编辑' }),
    watch('w2123456789abcdef', 'user:a', 'user:d', 'user:b', 'needs_you', { by: '编辑', target: '旧车道', to: '核对' }),
  ];
  let click, change, chatReads = 0;
  const original = ['window', 'document', 'setInterval'].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  t.after(() => { for (const [name, descriptor] of original) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  } });
  globalThis.window = { gugu: {
    async getContext() { return { locale: 'zh-CN' }; }, onContextChanged(fn) { change = fn; },
    readData: async (name) => JSON.stringify({ 'watch.json': {}, 'subscriptions.json': subs }[name] ?? {}),
    reportError: assert.fail,
    chats: {
      list: async () => { chatReads++; return { chats: [{ id: 'g1', kind: 'group' }, { id: 'd1', kind: 'dm' }] }; },
      members: async ({ chat }) => ({ members: chat === 'd1' ? [{ id: 'user:a', name: '编辑', kind: 'agent', avatar: 'data:image/png;base64,AAAA' }] : [{ id: 'user:b', name: '核对', kind: 'agent', avatar: 'data:image/png;base64,BBBB' }] }),
    },
    listAgents: async () => ({ unreached: [], agents: [
      { agentId: 'user:a', sessionId: 'sa', title: '编辑', presentation: { tone: 'idle', label: 'idle' } },
      { agentId: 'user:b', sessionId: 'sb', title: '核对', presentation: { tone: 'running', label: 'running' } },
    ] }),
  } };
  globalThis.document = {
    documentElement: {},
    querySelector: (s) => elements[s], querySelectorAll: () => [],
    addEventListener: (name, handler) => { if (name === 'click') click = handler; },
  };
  globalThis.setInterval = () => 0;
  await import('../app/main.js?labels');
  const graph = elements['#graph'].innerHTML;
  assert.equal([...graph.matchAll(/<g class="node"/g)].length, 3, 'every agent once on the ring');
  assert.equal([...graph.matchAll(/<g class="edge" /g)].length, 2, 'two watches of one pair share a line');
  assert.match(graph, /<g class="edge" data-level="everything" data-from="user:b" data-to="user:a">\s*<title>核对 → 编辑 · 出问题、等人或完成时提醒 · ×2</);
  assert.equal([...graph.matchAll(/data-from="user:b" data-to="user:a">[\s\S]*?<\/g>/g)][0][0].match(/class="spark"/g).length, 3, 'everything runs three sparks');
  assert.match(graph, /data-tone="running" data-id="user:b" data-receives data-face data-session="sb"/);
  assert.match(graph, /data-tone="gone" data-id="user:d">/);
  assert.match(graph, /<text class="state"[^>]*>运行中<\/text>/);
  assert.match(graph, /<text class="state"[^>]*>已离开<\/text>/);
  assert.match(graph, /data-id="user:a" data-receives data-face[^]*?<image class="face" href="data:image\/png;base64,AAAA"/, 'the face gugu draws for the agent');
  assert.match(graph, /data-id="user:b" data-receives data-face/);
  assert.match(graph, /data-id="user:d">[^]*?<text class="initial"[^>]*>旧</, 'no face known: its initial');
  assert.equal(chatReads, 1);
  assert.equal(elements['#summary'].textContent, '3 条关注 · 3 个智能体');
  const visible = (graph + elements['#watch-list'].innerHTML).replace(/<[^>]*>/g, '');
  assert.ok(subs.every((s) => !visible.includes(s.id)));
  assert.match(elements['#watch-list'].innerHTML, /核对 → 编辑/);
  await change({ locale: 'en-US' });
  assert.equal(document.documentElement.lang, 'en-US');
  assert.match(elements['#graph'].innerHTML, /All alerts including completion · ×2</);
  assert.match(elements['#graph'].innerHTML, />Running</);
  assert.match(elements['#watch-list'].innerHTML, /Stop watching/);
  assert.equal(elements['#summary'].textContent, '3 watches · 3 agents');
  assert.equal(chatReads, 1, 'faces are read once, not on every redraw');
  assert.equal(typeof click, 'function');
});

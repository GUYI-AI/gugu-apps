import { test } from 'node:test';
import assert from 'node:assert/strict';

// The control bar's page (control.js) in a minimal document: a click on the agent's name opens where that agent works —
// its session, or its private chat when that session is not on this computer (host API 66 `orChatWith`).
function element() {
  const listeners = {};
  return { hidden: false, disabled: false, textContent: '', title: '', dataset: {}, attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(type, fn) { listeners[type] = fn; },
    click() { return listeners.click?.(); } };
}
const ui = { '.bar': element(), '.identity': element(), '.agent': element(), '.task': element(), 'button:not(.agent)': element(),
  '.button-label': element(), '.stop-icon': element(), '.resume-icon': element() };
const calls = [];
let context = null, draw, answer = async () => {};
globalThis.document = { querySelector: selector => ui[selector], documentElement: { style: { setProperty() {} }, lang: '' }, body: { dataset: {} } };
globalThis.window = { gugu: {
  getContext: async () => context,
  onContextChanged(receive) { draw = receive; },
  showSession: async (...args) => { calls.push(['showSession', ...args]); },
  surfaces: { post: async message => { calls.push(['post', message]); await answer(); } },
} };
const task = '11111111-1111-4111-8111-111111111111', agent = 'user:33333333-3333-4333-8333-333333333333';
context = { locale: 'zh-CN', surface: { data: { generation: 1, state: 'driving', sessionId: task, agentId: agent, callerName: 'Codex' } } };
await import('../app/control.js');
await new Promise(resolve => setImmediate(resolve));

test('the name opens its session, naming the agent whose private chat opens when the session is not here', async () => {
  assert.equal(ui['.agent'].textContent, 'Codex');
  assert.equal(ui['.agent'].disabled, false);
  calls.length = 0;
  await ui['.agent'].click();
  assert.deepEqual(calls, [['showSession', task, { orChatWith: agent }]]);
  // Control: the Stop button still posts Stop to the program, and does not open anything.
  calls.length = 0;
  await ui['button:not(.agent)'].click();
  assert.deepEqual(calls, [['post', { generation: 1, action: 'stop' }]]);
});

const state = (generation, state) => ({ ...context, surface: { data: { ...context.surface.data, generation, state } } });
const button = () => [ui['.button-label'].textContent, ui['button:not(.agent)'].disabled];
const press = () => ui['button:not(.agent)'].click();

test('a press shows at once, outlives a redraw of the same state, and ends with the new one', async () => {
  draw(state(2, 'driving'));
  const sent = Promise.withResolvers(); answer = () => sent.promise;
  calls.length = 0;
  void press();
  assert.deepEqual(button(), ['正在停止', true]);
  void press();
  draw(state(2, 'driving'));
  assert.deepEqual(button(), ['正在停止', true]);
  assert.equal(calls.length, 1);
  sent.resolve();
  draw(state(2, 'paused'));
  assert.deepEqual(button(), ['继续', false]);
  assert.equal(ui['.task'].hidden, true);
});

test('a press that was refused, or that nothing answered, is told on the bar and can be made again', async t => {
  draw(state(3, 'driving'));
  answer = async () => { throw new Error('No window of this computer is connected'); };
  await press();
  assert.deepEqual([...button(), ui['.task'].textContent, ui['.task'].hidden], ['停止', false, '没停下来，请再按', false]);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  answer = () => new Promise(() => {});
  void press();
  assert.deepEqual(button(), ['正在停止', true]);
  assert.equal(ui['.task'].hidden, true);
  t.mock.timers.tick(3000);
  assert.deepEqual([...button(), ui['.task'].textContent], ['停止', false, '没停下来，请再按']);
  answer = async () => {};
  void press();
  draw(state(3, 'paused'));
  t.mock.timers.tick(3000);
  assert.deepEqual([...button(), ui['.task'].hidden], ['继续', false, true]);
});

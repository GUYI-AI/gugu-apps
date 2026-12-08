import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { createBrowserUse, TaskBrowser } from '../program-src/core.mjs';

const meta = { 'gugu/sessionId': 'owned-session' };
const browserUse = (apiVersion, calls) => createBrowserUse({ playwright: {}, dataDir: tmpdir(), settings: {}, log() {},
  gugu: { apiVersion, withCall: async (_meta, work) => { calls.push('call'); return work(); } } });
const text = result => result.content.map(block => block.text).join('');

test('browser_close closes the task page through its lease, inside the tool call', async () => {
  const calls = [], order = [];
  const use = browserUse(78, calls);
  const lease = { close: async options => { order.push(options?.page ? 'close-page' : 'release'); } };
  const browser = new TaskBrowser({ pages: {}, feedbackViews: {}, sessionId: 'owned-session', log() {},
    onGone: () => { order.push('gone'); use.browsers.delete('owned-session'); } });
  browser.lease = lease; browser.connecting = Promise.resolve({});
  browser.client = { close: async () => { order.push('client'); } };
  browser.server = { close: async () => { order.push('server'); } };
  use.browsers.set('owned-session', browser);
  const result = await use.callTool({ name: 'browser_close', arguments: {}, _meta: meta });
  assert.equal(result.isError, undefined);
  assert.equal(text(result), 'Closed the page.');
  assert.deepEqual(calls, ['call']);
  // Playwright is detached before the page closes, the lease is not merely released, and the next call starts afresh.
  assert.deepEqual(order, ['gone', 'client', 'server', 'close-page']);
  assert.equal(use.browsers.has('owned-session'), false);
});

test('browser_close with no page says so and closes nothing', async () => {
  const calls = [];
  const result = await browserUse(78, calls).callTool({ name: 'browser_close', arguments: {}, _meta: meta });
  assert.equal(text(result), 'No page is open in this task.');
  assert.deepEqual(calls, ['call']);
});

test('browser_close on a host older than App interface 78 is refused instead of pretending', async () => {
  const calls = [];
  const result = await browserUse(77, calls).callTool({ name: 'browser_close', arguments: {}, _meta: meta });
  assert.equal(result.isError, true);
  assert.match(text(result), /Update Gugu/);
  assert.deepEqual(calls, []);
});

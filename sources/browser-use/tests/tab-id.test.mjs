import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { agentVisibleTools, createBrowserUse, TaskBrowser } from '../program-src/core.mjs';

const meta = { 'gugu/sessionId': 'owned-session' };
const text = result => result.content.map(block => block.text).join('');

test('every visible tool takes an optional tab_id; withheld tools stay hidden', () => {
  const tools = agentVisibleTools([
    { name: 'browser_click', inputSchema: { type: 'object', properties: { ref: { type: 'string' } }, required: ['ref'] } },
    { name: 'browser_tabs', inputSchema: { type: 'object', properties: {} } },
  ]);
  assert.deepEqual(tools.map(tool => tool.name), ['browser_click']);
  assert.deepEqual(Object.keys(tools[0].inputSchema.properties), ['ref', 'tab_id']);
  assert.deepEqual(tools[0].inputSchema.required, ['ref']);
});

test('naming another tab hands the current page back and borrows that tab from the host', async () => {
  const acquired = [], order = [];
  const use = createBrowserUse({ playwright: {}, dataDir: tmpdir(), settings: {}, log() {},
    gugu: { apiVersion: 79, withCall: async (_meta, work) => work(),
      pages: { acquire: async (args) => { acquired.push(args); throw new Error('host: lent'); } } } });
  const current = new TaskBrowser({ pages: {}, feedbackViews: {}, sessionId: 'owned-session', log() {}, tab: 'tab-a',
    onGone: () => { order.push('gone'); use.browsers.delete('owned-session'); } });
  current.lease = { close: async (options) => { order.push(options?.page ? 'close-page' : 'release'); } };
  use.browsers.set('owned-session', current);

  const same = await use.callTool({ name: 'browser_snapshot', arguments: { tab_id: 'tab-a' }, _meta: meta }).catch(error => error);
  assert.deepEqual(order, [], 'the same tab keeps its connection');
  assert.ok(same);

  const result = await use.callTool({ name: 'browser_snapshot', arguments: { tab_id: 'tab-b' }, _meta: meta });
  assert.deepEqual(order, ['gone', 'release'], 'the person keeps the page that was handed back');
  assert.deepEqual(acquired, [{ tab: 'tab-b' }]);
  assert.match(text(result), /host: lent/);
});

test('tab_id on a host older than App interface 79 is refused, not ignored', async () => {
  const use = createBrowserUse({ playwright: {}, dataDir: tmpdir(), settings: {}, log() {},
    gugu: { apiVersion: 78, withCall: async () => assert.fail('no call should start') } });
  const result = await use.callTool({ name: 'browser_snapshot', arguments: { tab_id: 'tab-b' }, _meta: meta });
  assert.equal(result.isError, true);
  assert.match(text(result), /Update Gugu/);
});

import assert from 'node:assert/strict';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createBrowserUse, TaskBrowser } from '../program-src/core.mjs';

test('screenshots use the host workspaceRoot, or just task output without one', async (t) => {
  const temp = await realpath(tmpdir());
  const dataDir = await mkdtemp(path.join(temp, 'browser-use-data-'));
  const workspace = await mkdtemp(path.join(temp, 'browser-use-work-'));
  t.after(() => Promise.all([dataDir, workspace].map(dir => rm(dir, { recursive: true, force: true }))));
  const use = createBrowserUse({ playwright: {}, dataDir, settings: {}, log() {},
    gugu: { withCall: async (_meta, work) => work() } });
  const sent = [];
  t.mock.method(TaskBrowser.prototype, 'connect', async function () {
    return { callTool: ({ arguments: args }) => sent.push([this.workspace, args.filename]) };
  });
  const shot = (session, filename, root) => use.callTool({ name: 'browser_take_screenshot', arguments: { filename },
    _meta: { 'gugu/sessionId': session, 'gugu/workspaceRoot': root } });
  const absolute = path.join(workspace, 'shot.png');
  const output = path.join(dataDir, 'sessions', 'no-folder', 'shot.png');
  await shot('task', absolute, workspace);
  await shot('task', 'shot.png', workspace);
  assert.equal((await shot('task', path.join(dataDir, 'outside.png'), workspace)).isError, true);
  assert.equal((await shot('no-folder', absolute)).isError, true);
  await shot('no-folder', output);
  assert.deepEqual(sent, [[workspace, absolute], [workspace, 'shot.png'], [null, output]]);
});

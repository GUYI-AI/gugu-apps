import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inspectWatches, observe } from '../src/subscriptions.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'khan-test-'));
process.env.GUGU_EXTENSION_DATA_DIR = dir;
const tools = await import('../app/tools.js');
const read = (file) => fs.readFileSync(path.join(dir, file), 'utf8');
const by = 'user:a', target = 'user:b', to = 'user:c';
const agents = [by, target, to].map((agentId, i) => ({ agentId, sessionId: String(i), title: 'name-' + i, status: 'idle' }));
agents[1].deviceId = 'remote';
const report = { agents, unreached: [] };
const id = 'w' + createHash('sha256').update([by, target, to].join('|')).digest('hex').slice(0, 16);
const sample = { id, by, target, to, level: 'everything', stuckMinutes: 7 };
const g = globalThis.gugu = {
  async getContext() { return { locale: 'zh-CN' }; },
  async listAgents() { return report; },
  async readData(file) { return read(file); },
  async callProgram(name, args) { return { content: [{ text: tools[name].run(args, {}) }] }; },
};
const rows = () => JSON.parse(read('subscriptions.json'));
const mine = () => tools.watching.run({}, { agent: by }).mine;
const settings = (list) => list.map(({ id, level, stuckMinutes }) => ({ id, level, stuckMinutes }));

test('a watch is idempotent per triple and preserves active fleet rules', async (t) => {
  t.after(() => {
    for (const file of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, file));
    fs.rmdirSync(dir);
  });
  const watch = { notify: by, rulesFile: { id: 'old' }, since: 42 };
  fs.writeFileSync(path.join(dir, 'watch.json'), JSON.stringify(watch));
  assert.deepEqual(await tools.follow.run({ target, to, level: 'everything', stuck_minutes: 7 }, { agent: by }),
    { id, by, target, to, level: 'everything', stuckMinutes: 7, changed: false });
  assert.deepEqual(settings(mine()), [{ id, level: 'everything', stuckMinutes: 7 }]);
  assert.deepEqual(settings(tools.watching.run({}, { agent: to }).sent_to_me), [{ id, level: 'everything', stuckMinutes: 7 }]);
  assert.throws(() => tools.unwatch.run({ id }, { agent: target }), /No such/);
  assert.deepEqual(await tools.follow.run({ target: 'session:1', to: 'aid:c', level: 'everything' }, { agent: by }),
    { id, by, target, to, level: 'everything', stuckMinutes: 30, changed: true });
  assert.deepEqual(settings(mine()), [{ id, level: 'everything', stuckMinutes: 30 }]);
  await assert.rejects(tools.follow.run({ target, to: target }, { agent: by }), /own/);

  const sent = [];
  let state = {};
  const check = async (reading = report) => {
    state = JSON.parse(JSON.stringify(await inspectWatches(g, rows(), state, reading, Date.now(), async (body, receiver) => {
      sent.push({ body, receiver });
      return null;
    })));
  };
  await check();
  await check({ agents: [agents[0], agents[2]], unreached: [{ deviceId: 'remote' }] });
  assert.equal(mine().length, 1);
  agents[1].status = 'working';
  await check();
  agents[1].status = 'idle';
  await check();
  await check();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].receiver, to);
  assert.match(sent[0].body, /做完/);
  tools.unwatch.run({ id }, { agent: to });
  assert.deepEqual(mine(), []);
  agents[1].status = 'error';
  await check();
  assert.equal(sent.length, 1);
  assert.deepEqual(JSON.parse(read('watch.json')), watch);

  await tools.follow.run({ target }, { agent: to });
  await tools.follow.run({ target, to }, { agent: by });
  agents[1].status = 'working';
  await check();
  agents[1].status = 'error';
  await check();
  assert.equal(sent.length, 2, 'two requesters share one delivery');
  await check({ agents: [agents[0], agents[2]], unreached: [] });
  assert.equal(rows().length, 0);
});

test('a stopped turn is quiet, and a terminal or missing tool clock never counts as stuck', () => {
  const before = { status: 'working', started: 0, sent: {} };
  const see = (patch) => observe(sample, before, { status: 'working', ...patch }, 600_000).pending;
  assert.equal(see({ status: 'idle', detail: 'plain' }), undefined);
  assert.equal(see({ status: 'needs_user' }), 'waiting');
  assert.equal(see({}), undefined);
  assert.equal(see({ transport: 'pty', lastActionAt: new Date(0).toISOString() }), undefined);
  assert.equal(see({ transport: 'acp', lastActionAt: new Date(0).toISOString() }), 'stuck');
});

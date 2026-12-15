import { isChinese } from './words.js';
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { LEVELS, subscriptions } from './subscriptions.js';

const file = path.join(process.env.GUGU_EXTENSION_DATA_DIR, 'subscriptions.json');
const idOf = ({ by, target, to }) => 'w' + createHash('sha256').update([by, target, to].join('|')).digest('hex').slice(0, 16);

function list() {
  try { return subscriptions(fs.readFileSync(file, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}

// The App runs one program. No await between read and rename, even on bulk import.
function save(rows) {
  const text = JSON.stringify(rows);
  if (Buffer.byteLength(text) > 8 * 1024 * 1024) throw new Error('关注列表超过 8 MB');
  fs.writeFileSync(file + '.tmp', text);
  fs.renameSync(file + '.tmp', file);
}

function resolve(agents, address) {
  const row = agents.find((a) => a.agentId === address || 'aid:' + a.agentId.slice(5) === address
    || (a.sessionId && 'session:' + a.sessionId === address));
  if (!row) throw new Error('No current agent for ' + address + '. Check the address and whether its computer is online.');
  return row;
}

function validate(sub) {
  if (sub.target === sub.to) throw new Error('The target cannot receive its own reminders');
  if (!LEVELS.includes(sub.level)) throw new Error('Invalid level');
  if (!Number.isFinite(sub.stuckMinutes) || sub.stuckMinutes < 1) throw new Error('stuck_minutes must be at least 1');
}

function begin(sub, row) {
  return { ...sub, revision: randomUUID(), initial: { status: row.status, started: Date.now(), sent: {} } };
}

export const follow = {
  description: 'Watch one agent across restarts. trouble = error, gone or stuck. needs_you adds waiting for a person. everything adds completion (status only). Calling again changes that watch. Use watching to list and unwatch to cancel.',
  inputSchema: { type: 'object', required: ['target'], properties: {
    target: { type: 'string', description: 'session:<id>, aid:<id> or user:<uuid>' },
    to: { type: 'string', description: 'Receiver, same address forms. Defaults to you.' },
    level: { type: 'string', enum: LEVELS, default: 'trouble' },
    stuck_minutes: { type: 'number', minimum: 1, default: 30 },
  } },
  async run({ target, to, level = 'trouble', stuck_minutes: stuckMinutes = 30 }, { agent }) {
    if (!agent) throw new Error('An agent must call follow');
    const { agents } = await gugu.listAgents({ report: true });
    const watched = resolve(agents, target);
    const receiver = resolve(agents, to ?? agent);
    const sub = { by: agent, target: watched.agentId, to: receiver.agentId, level, stuckMinutes };
    validate(sub);
    const id = idOf(sub);
    const all = list();
    const same = all.find((s) => s.id === id);
    if (same) Object.assign(same, { level, stuckMinutes });
    else all.push(begin({ ...sub, id, createdAt: new Date().toISOString(),
      titles: { by: agents.find((a) => a.agentId === agent)?.title ?? null, target: watched.title, to: receiver.title },
      devices: { target: watched.deviceId ?? null, to: receiver.deviceId ?? null },
    }, watched));
    save(all);
    return { id, ...sub, changed: Boolean(same) };
  },
};

export const unwatch = {
  description: 'Cancel a single watch you created or receive. Use its id from follow or watching. Fleet rules stay active.',
  inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string' } } },
  run({ id, revision }, { agent }) {
    const all = list();
    const sub = all.find((s) => s.id === id);
    if (!sub || (agent && sub.by !== agent && sub.to !== agent)) throw new Error('No such watch for you');
    if (revision && sub.revision !== revision) throw new Error('This watch has changed');
    save(all.filter((s) => s !== sub));
    return 'stopped ' + id;
  },
};

export const watching = {
  description: 'List individual watches you created, receive, or are the subject of.',
  annotations: { readOnlyHint: true },
  inputSchema: { type: 'object', properties: {} },
  run(_, { agent }) {
    if (!agent) throw new Error('An agent must call watching');
    const all = list();
    const publicRow = ({ revision, initial, ...sub }) => sub;
    return {
      mine: all.filter((s) => s.by === agent).map(publicRow),
      sent_to_me: all.filter((s) => s.to === agent && s.by !== agent).map(publicRow),
      watching_me: all.filter((s) => s.target === agent).map(({ id, by, level }) => ({ id, by, level })),
    };
  },
};

function fromRadar(row, agents, zh) {
  const { id, by, target, to, level, stuckMinutes, createdAt, titles, devices } = row;
  const sub = { id, by, target, to, level, stuckMinutes, createdAt };
  validate(sub);
  if (![by, target, to].every((s) => typeof s === 'string' && /^user:[a-z0-9-]+$/i.test(s))
    || id !== idOf(sub) || typeof createdAt !== 'string' || !Number.isFinite(Date.parse(createdAt))) {
    throw new Error(zh ? '雷达订阅的编号、地址或时间不正确' : 'Invalid Radar watch ID, address or date');
  }
  const optional = (s) => {
    if (s == null || typeof s === 'string') return s ?? null;
    throw new Error(zh ? '雷达订阅中的名称或设备格式不正确' : 'Invalid name or device in Radar watch');
  };
  const watched = resolve(agents, target);
  resolve(agents, by);
  resolve(agents, to);
  sub.titles = { by: optional(titles?.by), target: optional(titles?.target), to: optional(titles?.to) };
  sub.devices = { target: optional(devices?.target), to: optional(devices?.to) };
  return begin(sub, watched);
}

// Only the person's page can authorize a transfer for other agents. A subscription
// id identifies a triple, it does not authenticate the person pasting it.
export const import_radar = {
  description: 'Import a Radar snapshot from the Khan tab.',
  _meta: { ui: { visibility: ['app'] } },
  inputSchema: { type: 'object', required: ['snapshot'], properties: { snapshot: { type: 'string' } } },
  async run({ snapshot }, { agent }) {
    if (agent) throw new Error('Only the person using the Khan tab can import watches');
    const zh = isChinese((await gugu.getContext()).locale);
    let data;
    try { data = JSON.parse(snapshot); }
    catch { throw new Error(zh ? '请粘贴雷达导出的完整订阅' : 'Paste the full export from Radar'); }
    if (data?.format !== 'radar/subscriptions/1' || !Array.isArray(data.subscriptions)) throw new Error(zh ? '请粘贴雷达导出的订阅' : 'Paste the watches exported from Radar');
    const { agents } = await gugu.listAgents({ report: true });
    const incoming = data.subscriptions.map((row) => fromRadar(row, agents, zh));
    const all = list();
    const ids = new Set(all.map((s) => s.id));
    const before = all.length;
    for (const sub of incoming) {
      if (ids.has(sub.id)) continue;
      ids.add(sub.id);
      all.push(sub);
    }
    const added = all.length - before;
    if (added) save(all);
    return JSON.stringify({ added, skipped: incoming.length - added });
  },
};

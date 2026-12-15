import { isChinese, wordsFor } from './words.js';

// One identity per requester, target and receiver. Multiple requesters on the same
// route share a delivery, but keep their own settings and cancellation rights.
export const LEVELS = ['trouble', 'needs_you', 'everything'];
export const route = (sub) => sub.target + '>' + sub.to;

export function subscriptions(raw, locale = 'zh-CN') {
  if (raw == null) return [];
  const rows = JSON.parse(raw);
  if (!Array.isArray(rows)) throw new Error(isChinese(locale) ? '无法读取关注列表' : 'Could not read watches');
  return rows;
}

export function unreachable(report, device) {
  return device != null && (report.unreached.some((u) => u.deviceId == null || u.deviceId === device)
    || report.devices?.some((d) => d.deviceId === device && !d.online));
}

// Observe transitions, including a short turn that started just after watch().
// Keep the previous observation while either endpoint is offline.
export function observe(sub, before, row, now) {
  const status = row?.status ?? (row ? null : 'gone');
  if (status === null) return before;
  const fresh = status === 'working' && before.status !== 'working';
  const state = { ...before, ...(fresh ? { started: now, sent: {} } : {}) };
  state.status = status;
  if (row) state.device = row.deviceId ?? null;
  let event;
  if (status === 'gone' || (status === 'error' && row.failure)) event = 'gone';
  else if (status === 'error') event = 'failed';
  else if (status === 'needs_user') event = 'waiting';
  else if (status === 'idle' && before.status === 'working' && row.detail !== 'plain') event = 'done';
  if (status !== before.status) state.pending = event;
  if (status === 'working' && row.transport !== 'pty' && row.lastActionAt) {
    const minutes = Math.floor((now - Math.max(state.started, Date.parse(row.lastActionAt))) / 60_000);
    if (minutes >= sub.stuckMinutes) state.pending = 'stuck';
  }
  if (state.sent[state.pending]) delete state.pending;
  return state;
}

export function wants(sub, event) {
  if (event === 'done') return sub.level === 'everything';
  if (event === 'waiting') return sub.level !== 'trouble';
  return Boolean(event);
}

export async function program(g, name, args) {
  const reply = await g.callProgram(name, args);
  const text = reply.content?.[0]?.text;
  if (reply.isError) throw new Error(text ?? name + ' failed');
  return text;
}

export async function inspectWatches(g, all, previous, report, now, send) {
  const agents = new Map(report.agents.map((a) => [a.agentId, a]));
  const paths = new Map();
  for (const sub of all) {
    const key = route(sub);
    if (!paths.has(key)) paths.set(key, []);
    paths.get(key).push(sub);
  }
  const next = {};
  for (const [key, group] of paths) {
    const sub = group[0];
    const row = agents.get(sub.target);
    const receiver = agents.get(sub.to);
    const last = previous[key];
    const before = group.some((s) => last?.revisions.includes(s.revision)) ? last : sub.initial;
    const end = async () => {
      for (const { id, revision } of group) await program(g, 'unwatch', { id, revision });
    };
    next[key] = { ...before, revisions: group.map((s) => s.revision) };
    if (!receiver && unreachable(report, before.receiver ?? sub.devices.to)) continue;
    if (!receiver) { await end(); continue; }
    next[key].receiver = receiver.deviceId ?? null;
    if (!row && unreachable(report, before.device ?? sub.devices.target)) continue;
    const shortest = group.reduce((a, b) => a.stuckMinutes <= b.stuckMinutes ? a : b);
    const state = next[key] = observe(shortest, next[key], row, now);
    const event = state.pending;
    const interested = group.filter((s) => wants(s, event));
    if (!interested.length) delete state.pending;
    else {
      // A cancellation may have arrived while listAgents or another delivery was in flight.
      const current = subscriptions(await g.readData('subscriptions.json'));
      const active = interested.filter((s) => current.some((c) => c.revision === s.revision && wants(c, event)));
      if (!active.length) continue;
      const who = row?.title ?? sub.titles.target ?? sub.target;
      const source = row?.deviceId ? ' · ' + (row.deviceLabel ?? row.deviceId) + ' ' + (row.statusAt ?? '') : '';
      const { locale } = await g.getContext();
      const zh = isChinese(locale);
      const ids = active.map((s) => s.id).join(zh ? '、' : ', ');
      const stop = row ? (zh ? '取消关注请用 khan__unwatch，编号 ' : 'Stop with khan__unwatch using ') + ids
        : zh ? '这条关注已结束' : 'This watch has ended';
      const message = (zh ? '大汗提醒 · ' : 'Khan · ') + who + ' ' + wordsFor(locale).events[event] + source + '\n'
        + (row?.sessionId ? 'session:' + row.sessionId + ' · ' : '') + stop + (zh ? '。无需回复。' : '. No reply needed.');
      const error = await send(message, sub.to);
      state.delivery = { at: now, event, error };
      if (error) continue;
      state.sent[event] = true;
      delete state.pending;
    }
    if (!row) await end();
  }
  return next;
}

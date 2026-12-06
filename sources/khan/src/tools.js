import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_CONFIG, parseConfig, evaluate, describe, markSent } from './rules.js';

// 大汗 watches from its program (a headless server runs no background page without Chrome). The rules are a chat text
// file an agent hands to `watch`: the program keeps it open, following it for that agent — which is also what keeps
// the program from being reclaimed when idle — and an edit to it applies at once.
const dir = process.env.GUGU_EXTENSION_DATA_DIR;
const file = (name) => path.join(dir, name);
const loadState = () => { try { return JSON.parse(fs.readFileSync(file('state.json'), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; } };
const saveState = (patch) => {
  const next = { ...loadState(), ...patch };
  fs.writeFileSync(file('.state.json.tmp'), JSON.stringify(next, null, 2));
  fs.renameSync(file('.state.json.tmp'), file('state.json'));
  return next;
};

let rules = null; // the open rules file
let cfg = null;
let nextTickAt = 0;
let busy = false;

const note = (message) => saveState({ lastError: { at: Date.now(), message } });

async function follow() {
  const { rulesFile } = loadState();
  if (!rulesFile || (rules && rules.entry.id === rulesFile.id && rules.status !== 'gone')) return;
  rules?.close();
  rules = null;
  const f = await gugu.files.open(rulesFile);
  if (f.type !== 'text') { f.close(); throw new Error(`${f.entry.name} is not a text file`); }
  rules = f;
  const read = () => { cfg = parseConfig(f.text); saveState({ config: { at: Date.now(), rules: cfg.rules.map((r) => r.name), errors: cfg.errors } }); };
  read();
  f.onChange(() => { read(); nextTickAt = 0; }); // an edit applies at the next beat, not after `every`
}

async function tick(send) {
  const now = Date.now();
  const state = loadState();
  const report = await gugu.listAgents({ report: true });
  const { fire, state: ruleState } = evaluate(cfg, report, state.rules ?? {}, now);
  const sent = [];
  if (send) {
    for (const item of fire) {
      try {
        await gugu.dispatch(describe(item, report, now), { to: { agent: state.notify } });
        markSent(ruleState, item, now);
        sent.push({ rule: item.rule.name, at: now, nth: item.nth });
      } catch (e) {
        sent.push({ rule: item.rule.name, at: now, error: `${e.code ?? ''} ${e.message}`.trim() }); // not counted: next beat tries again
      }
    }
  }
  saveState({
    ...(send ? { rules: ruleState } : {}),
    lastTick: { at: now, agents: report.agents.length, unreached: report.unreached.length, matching: fire.map((f) => f.rule.name) },
    sent: [...sent, ...(loadState().sent ?? [])].slice(0, 50),
  });
  return { fire, report };
}

// One beat, set outside every call: what it opens and sends is the App's own, by its capability words.
setInterval(async () => {
  if (busy || !loadState().notify) return;
  busy = true;
  try {
    await follow();
    if (cfg && Date.now() >= nextTickAt) {
      nextTickAt = Date.now() + cfg.every;
      await tick(true);
    }
  } catch (e) { note(e.message); } finally { busy = false; }
}, 10e3);

export const watch = {
  description: '大汗: watch the whole fleet by the rules in a chat text file you hand over (one rule a line; `wake [after 10m] [every 30m] [max 3] [where <cond>] if|unless <cond> : "message"`, conditions as in folder rules; `state` is running, parked, needs_user, error, done, idle, online or none, and `done` holds only until someone reads the result, then it is `idle`); hits are sent to you. An empty file gets the default rules. Call again after a gugu restart.',
  inputSchema: { type: 'object', required: ['rules'], properties: { rules: { type: 'string', format: 'gugu-file', description: 'the rules file, e.g. 大汗规则.txt in a chat' } } },
  async run({ rules: id }, { agent }) {
    if (!agent) throw new Error('No calling agent to notify');
    const f = await gugu.files.open({ id });
    try {
      if (f.type !== 'text') throw new Error(`${f.entry.name} is not a text file`);
      if (!f.text.trim()) f.insert(0, DEFAULT_CONFIG);
      const parsed = parseConfig(f.text);
      saveState({ notify: agent, rulesFile: { chat: f.entry.chat, id: f.entry.id }, watchingSince: Date.now(), rules: {} });
      cfg = parsed;
      const { fire, report } = await tick(false);
      nextTickAt = Date.now() + parsed.every;
      return [
        `watching ${report.agents.length} agents (${report.unreached.length} machines unreached) every ${parsed.every / 60e3} min by ${f.entry.name}; rules: ${parsed.rules.map((r) => r.name).join(' · ')}`,
        ...parsed.errors.map((e) => `rules error: ${e}`),
        fire.length ? `matching now (sent from the next beat): ${fire.map((x) => x.rule.name).join(' · ')}` : 'nothing matches now',
      ].join('\n');
    } finally { f.close(); }
  },
};

export const check = {
  description: '大汗: what the watched rules match right now, without sending; and whether the watcher is running.',
  inputSchema: { type: 'object', properties: {} },
  async run() {
    const s = loadState();
    if (!cfg) return `not watching${s.lastError ? `; last error: ${s.lastError.message}` : ''}: hand a rules file to khan__watch`;
    const now = Date.now();
    const report = await gugu.listAgents({ report: true });
    const { fire } = evaluate(cfg, report, {}, now);
    return [
      `${report.agents.length} agents; unreached: ${report.unreached.map((u) => u.label ?? u.deviceId).join(', ') || 'none'}; rules file ${rules ? `${rules.entry.name} (open)` : 'not open'}; last beat ${s.lastTick ? new Date(s.lastTick.at).toISOString() : 'never'}${s.lastError ? `; last error ${new Date(s.lastError.at).toISOString()}: ${s.lastError.message}` : ''}`,
      ...cfg.errors.map((e) => `rules error: ${e}`),
      ...fire.map((x) => describe({ ...x, nth: 1 }, report, now)),
    ].join('\n\n').slice(0, 7500);
  },
};

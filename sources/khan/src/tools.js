import fs from 'node:fs';
import path from 'node:path';
import { defaultConfig, parseConfig, evaluate, describe } from './rules.js';

// The watching is the background page's (background.js), which gugu starts with itself. These tools only hand it the
// rules file (watch.json) and read what it last did (state.json, its own file).
const dir = process.env.GUGU_EXTENSION_DATA_DIR;
const file = (name) => path.join(dir, name);
const readJson = (name) => { try { return JSON.parse(fs.readFileSync(file(name), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; } };
const iso = (at) => new Date(at).toISOString();

export const watch = {
  description: '大汗: watch the whole fleet by the rules in a chat text file you hand over (one rule a line; `wake [after 10m] [every 30m] [max 3] [where <cond>] if|unless <cond> : "message"`, conditions as in folder rules; `state` is running, parked, needs_user, error, done, idle, online or none, and `done` holds only until someone reads the result, then it is `idle`); hits are sent to you. An empty file gets the default rules. The watch goes on across gugu restarts.',
  inputSchema: { type: 'object', required: ['rules'], properties: { rules: { type: 'string', format: 'gugu-file', description: 'the rules file, e.g. 大汗规则.txt in a chat' } } },
  async run({ rules: id }, { agent }) {
    if (!agent) throw new Error('No calling agent to notify');
    const f = await gugu.files.open({ id });
    try {
      if (f.type !== 'text') throw new Error(`${f.entry.name} is not a text file`);
      if (!f.text.trim()) f.insert(0, defaultConfig((await gugu.getContext()).locale));
      const cfg = parseConfig(f.text);
      const report = await gugu.listAgents({ report: true });
      const { fire } = evaluate(cfg, report, {}, Date.now());
      const next = { notify: agent, rulesFile: { chat: f.entry.chat, id: f.entry.id }, since: Date.now() };
      fs.writeFileSync(file('.watch.json.tmp'), JSON.stringify(next, null, 2));
      fs.renameSync(file('.watch.json.tmp'), file('watch.json'));
      return [
        `watching ${report.agents.length} agents (${report.unreached.length} machines unreached) every ${cfg.every / 60e3} min by ${f.entry.name}; rules: ${cfg.rules.map((r) => r.name).join(' · ')}`,
        ...cfg.errors.map((e) => `rules error: ${e}`),
        fire.length ? `matching now (sent from ${cfg.every / 60e3} min on): ${fire.map((x) => x.rule.name).join(' · ')}` : 'nothing matches now',
      ].join('\n');
    } finally { f.close(); }
  },
};

export const check = {
  description: '大汗: what the watched rules match right now, without sending; and when the watcher last beat.',
  inputSchema: { type: 'object', properties: {} },
  async run() {
    const w = readJson('watch.json');
    const s = readJson('state.json');
    if (!w.notify) return 'not watching: hand a rules file to khan__watch';
    const lastError = s.lastError ? `; last error ${iso(s.lastError.at)}: ${s.lastError.message}` : '';
    if (s.watchSince !== w.since || !s.config) {
      return `the watcher has not picked up the watch of ${iso(w.since)} yet${lastError}. It is 大汗's background page, started with gugu; a server needs Chrome or Chromium for it (GUGU_APP_BROWSER_CHROME), see the server log`;
    }
    const cfg = parseConfig(s.config.text);
    const now = Date.now();
    const report = await gugu.listAgents({ report: true });
    const { fire } = evaluate(cfg, report, {}, now);
    return [
      `${report.agents.length} agents; unreached: ${report.unreached.map((u) => u.label ?? u.deviceId).join(', ') || 'none'}; rules read ${iso(s.config.at)}; every ${cfg.every / 60e3} min; last beat ${s.lastTick ? iso(s.lastTick.at) : 'never'}${lastError}`,
      ...cfg.errors.map((e) => `rules error: ${e}`),
      ...fire.map((x) => describe({ ...x, nth: 1 }, report, now)),
    ].join('\n\n').slice(0, 7500);
  },
};

export { follow, unwatch, watching, import_radar } from './follows.js';

import { parseConfig, evaluate, describe, markSent } from './rules.js';

// 大汗 watches from its background page: gugu starts it when gugu starts (a server needs Chrome or Chromium for it),
// so a restart needs nobody to call a tool. `khan__watch` only writes watch.json (who is told, which rules file);
// this page is the only writer of state.json (what was sent, the last beat, the rules as last read).
import { subscriptions, inspectWatches } from './subscriptions.js';

const g = window.gugu;
const BEAT = 10e3;

const readJson = async (name) => JSON.parse((await g.readData(name)) ?? '{}');
let state = null; // state.json, held here because this page is its only writer
const save = (patch) => { state = { ...state, ...patch }; return g.writeData('state.json', JSON.stringify(state, null, 2)); };

let since = null; // watch.since of the watch being followed
let rules = null; // the open rules file
let cfg = null;
let nextTickAt = 0; // beat at once: after a gugu restart the time since the last beat is unknown
let busy = false;

async function follow(watch) {
  if (watch.since === since && rules && rules.status !== 'gone') return;
  rules?.close();
  rules = null;
  const fresh = state.watchSince !== watch.since; // a watch this page has not followed yet, not this page restarting
  if (fresh) await save({ rules: {}, sent: [], watchSince: watch.since });
  since = watch.since;
  const f = await g.files.open(watch.rulesFile);
  if (f.type !== 'text') { f.close(); throw new Error(`${f.entry.name} is not a text file`); }
  rules = f;
  const read = () => {
    cfg = parseConfig(f.text);
    return save({ config: { at: Date.now(), text: f.text, rules: cfg.rules.map((r) => r.name), errors: cfg.errors } });
  };
  await read();
  // A new watch first sends one `every` after it (the watch call already said what matches); a restart beats at once.
  if (fresh) nextTickAt = watch.since + cfg.every;
  f.onChange(() => { nextTickAt = 0; read().catch((e) => g.reportError(e.message)); }); // an edit applies at the next beat
}

async function send(message, agent) {
  try { await g.dispatch(message, { to: { agent } }); return null; }
  catch (e) { return [e.code, e.message].filter(Boolean).join(' ') || 'dispatch failed'; }
}

async function tick(watch, report, now) {
  const { fire, state: ruleState } = evaluate(cfg, report, state.rules ?? {}, now);
  const sent = [];
  for (const item of fire) {
    const error = await send(describe(item, report, now), watch.notify);
    if (!error) markSent(ruleState, item, now);
    sent.push({ rule: item.rule.name, at: now, ...(error ? { error } : { nth: item.nth }) });
  }
  await save({
    rules: ruleState,
    lastTick: { at: now, agents: report.agents.length, unreached: report.unreached.length, matching: fire.map((f) => f.rule.name) },
    sent: [...sent, ...(state.sent ?? [])].slice(0, 50),
  });
}

state = await readJson('state.json');
if (state.notify && (await g.readData('watch.json')) === null) {
  // 0.2.4 kept the watch in state.json: move it once, as the same watch (its sends and counts stay).
  const { notify, rulesFile, watchingSince, ...rest } = state;
  await g.writeData('watch.json', JSON.stringify({ notify, rulesFile, since: watchingSince }, null, 2));
  state = rest;
  await save({ watchSince: watchingSince });
}
// Local agent changes can come between two beats. Coalesce concurrent signals and
// share one fleet read, without changing the rules file's own cadence.
let again = false;
let rulesDue = false;
async function beat() {
  if (busy) { again = true; return; }
  busy = true;
  try {
    let reading;
    const report = () => reading ??= g.listAgents({ report: true });
    try {
      const all = subscriptions(await g.readData('subscriptions.json'));
      if (all.length) {
        const paths = await inspectWatches(g, all, state.paths ?? {}, await report(), Date.now(), send);
        if (JSON.stringify(paths) !== JSON.stringify(state.paths)) await save({ paths });
      } else if (state.paths && Object.keys(state.paths).length) await save({ paths: {} });
    } catch (err) {
      g.reportError('单人关注巡查失败 · ' + err.message);
    }
    // A local status signal can arrive before sign-in. Open the chat file only
    // on the original timer, never on startup or because an agent changed.
    if (!rulesDue) return;
    rulesDue = false;
    const watch = await readJson('watch.json');
    if (!watch.notify) return;
    await follow(watch);
    if (Date.now() >= nextTickAt) {
      nextTickAt = Date.now() + cfg.every;
      await tick(watch, await report(), Date.now());
    }
  } catch (e) {
    g.reportError(e.message);
    await save({ lastError: { at: Date.now(), message: e.message } }).catch((err) => g.reportError('Could not save state.json: ' + err.message));
  } finally {
    busy = false;
    if (again) { again = false; void beat(); }
  }
}
g.onAgentsChanged(beat);
setInterval(() => { rulesDue = true; return beat(); }, BEAT);

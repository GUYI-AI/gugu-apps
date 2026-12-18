import { defaultConfig, stateLabel, VARIABLES, COUNT_KEYS, parseConfig } from './rules.js';
import { wordsFor } from './words.js';
import { program, subscriptions, route } from './subscriptions.js';
import { layout } from './graph.js';

const g = window.gugu;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let rulesFile = null; // the watched rules file, bound to the textarea
let locale, w;

function setLanguage(next) {
  locale = next;
  w = wordsFor(locale);
  document.documentElement.lang = locale;
  document.title = w.name;
  // Only bundled translations contain markup. Never substitute chat data here.
  for (const el of document.querySelectorAll('[data-word]')) el.innerHTML = w[el.dataset.word];
  for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label', w[el.dataset.label]);
  if (!rulesFile) $('#config').value = defaultConfig(locale);
}

async function drawRules() {
  const cfg = parseConfig($('#config').value);
  $('#errors').innerHTML = cfg.errors.map((e) => `<p role="alert">${esc(e)}</p>`).join('');
  $('#vars').textContent = `${Object.keys(VARIABLES).filter((k) => !k.startsWith('count.')).join(' · ')} · count.{${COUNT_KEYS.join(', ')}}`;
  const state = JSON.parse((await g.readData('state.json')) ?? '{}');
  $('#saved').textContent = [
    rulesFile ? w.file(rulesFile.entry.name) : w.noFile,
    state.lastTick ? w.beat(new Date(state.lastTick.at).toLocaleTimeString(locale), state.lastTick.agents) : w.noBeat,
    state.lastError?.at > (state.lastTick?.at ?? 0) ? `${w.lastError} · ${state.lastError.message}` : '',
  ].filter(Boolean).join(' · ');
  $('#sent').innerHTML = (state.sent ?? []).map((s) => `<li${s.error ? ' data-failed' : ''}><div><strong>${esc(s.rule)}</strong><span>${s.error ? `${w.failed} · ${esc(s.error)}` : esc(w.sent(s.nth))}</span></div><gugu-time datetime="${new Date(s.at).toISOString()}"></gugu-time></li>`).join('')
    || `<li><div><span class="muted">${w.none}</span></div></li>`;
}

// How far each level reaches along trouble → waiting → done; the widest of a pair's watches draws its arrow.
const REACH = { trouble: 1, needs_you: 2, everything: 3 };
const LEVEL_OF = ['', 'trouble', 'needs_you', 'everything'];
// Cut a name to what fits `room` px at 13px: a wide (CJK) character takes 13px, others about 7.5.
const clip = (text, room) => {
  let used = 0;
  const chars = [...text];
  for (let i = 0; i < chars.length; i++) {
    used += /[ᄀ-￿]/.test(chars[i]) ? 13 : 7.5;
    if (used > room) return chars.slice(0, i).join('').trimEnd() + '…';
  }
  return text;
};

// Faces as gugu draws them (their upload, else the default face from their id). An App only gets them from the
// members of chats the reader is in; each agent sits in its owner's private chat with it, so those are read first.
const faces = new Map();
const sought = new Set();
async function readFaces(ids) {
  const wanted = ids.filter((id) => !sought.has(id));
  if (!wanted.length) return;
  wanted.forEach((id) => sought.add(id));
  try {
    const { chats } = await g.chats.list();
    const rank = { dm: 0, group: 1, topic: 2 };
    for (const chat of chats.sort((a, b) => rank[a.kind] - rank[b.kind])) {
      if (wanted.every((id) => faces.has(id))) break;
      for (const m of (await g.chats.members({ chat: chat.id })).members) if (m.avatar && !faces.has(m.id)) faces.set(m.id, m.avatar);
    }
  } catch (e) {
    wanted.forEach((id) => sought.delete(id));
    g.reportError(`${w.facesFailed} · ${e.message}`);
  }
}

/** Ring order: each receiver, busiest first, followed by the agents it hears about, so most curves stay short. */
function ringOrder(pairs, names, busy) {
  const into = new Map();
  for (const p of pairs) (into.get(p.to) ?? into.set(p.to, []).get(p.to)).push(p.from);
  const byName = (a, b) => busy(a) - busy(b) || names.get(a).localeCompare(names.get(b), locale);
  const order = [];
  const put = (id) => { if (!order.includes(id)) order.push(id); };
  for (const [to, from] of [...into].sort(([a, x], [b, y]) => y.length - x.length || byName(a, b))) {
    put(to);
    from.sort(byName).forEach(put);
  }
  return order;
}

/** The SVG: every agent once on a ring, each watch a glowing curve through the middle, sparks running to the alerted. */
function graphSvg(subs, live, state) {
  const title = (id, fallback) => live.get(id)?.title || fallback || w.unnamed;
  const names = new Map();
  const pairs = new Map();
  for (const s of subs) {
    names.set(s.target, title(s.target, s.titles.target));
    names.set(s.to, title(s.to, s.titles.to));
    const key = s.target + '>' + s.to;
    const pair = pairs.get(key) ?? { from: s.target, to: s.to, reach: 0, subs: [] };
    pair.reach = Math.max(pair.reach, REACH[s.level]);
    pair.subs.push(s);
    pairs.set(key, pair);
  }
  const busy = (id) => ['error', 'needs_user', 'running', 'parked'].includes(live.get(id)?.tone) ? 0 : 1;
  const receivers = new Set([...pairs.values()].map((p) => p.to));
  const { nodes, paths, width, height, cx, cy, R } = layout(ringOrder([...pairs.values()], names, busy), [...pairs.values()]);
  const f = (v) => v.toFixed(1);
  const grads = paths.map((p, i) => `<linearGradient id="wire-${i}" data-level="${LEVEL_OF[p.reach]}" gradientUnits="userSpaceOnUse" x1="${f(p.x1)}" y1="${f(p.y1)}" x2="${f(p.x2)}" y2="${f(p.y2)}"><stop offset="0" class="fade"></stop><stop offset="1"></stop></linearGradient>`).join('');
  const wires = paths.map((p, i) => {
    const level = LEVEL_OF[p.reach];
    const last = state.paths?.[route(p.subs[0])]?.delivery;
    const sparks = Array.from({ length: p.reach }, (_, k) => `<circle class="spark" r="2.6" style="offset-path: path('${p.d}'); animation-delay: ${(-k * 2.4 / p.reach - i * 0.37).toFixed(2)}s"></circle>`).join('');
    return `<g class="edge" data-level="${level}" data-from="${esc(p.from)}" data-to="${esc(p.to)}">
      <title>${esc(names.get(p.from))} → ${esc(names.get(p.to))} · ${esc(w.levels[level])}${p.subs.length > 1 ? ` · ×${p.subs.length}` : ''}${last ? ` · ${esc(w.events[last.event])} ${esc(new Date(last.at).toLocaleString(locale))}` : ''}</title>
      <path class="glow" d="${p.d}"></path><path class="wire" d="${p.d}" stroke="url(#wire-${i})"></path>${sparks}</g>`;
  }).join('');
  const dots = nodes.map((p, i) => {
    const agent = live.get(p.id);
    const tone = agent ? agent.tone : 'gone';
    const sub = agent ? agent.label : w.gone;
    const name = names.get(p.id);
    const { x, y, anchor, room } = p.label;
    return `<g class="node" data-tone="${tone}" data-id="${esc(p.id)}"${receivers.has(p.id) ? ' data-receives' : ''}${faces.has(p.id) ? ' data-face' : ''}${agent?.sessionId ? ` data-session="${esc(agent.sessionId)}" tabindex="0" role="button"` : ''}>
      <title>${esc(name)} · ${esc(sub)}</title>
      <circle class="halo" cx="${f(p.x)}" cy="${f(p.y)}" r="${p.r + 6}"></circle>
      <circle class="ring" cx="${f(p.x)}" cy="${f(p.y)}" r="${p.r}"></circle>
      <circle class="orb" cx="${f(p.x)}" cy="${f(p.y)}" r="${p.r}"></circle>
      ${faces.has(p.id)
    ? `<clipPath id="face-${i}"><circle cx="${f(p.x)}" cy="${f(p.y)}" r="${p.r - 2.5}"></circle></clipPath><image class="face" href="${esc(faces.get(p.id))}" x="${f(p.x - p.r + 2.5)}" y="${f(p.y - p.r + 2.5)}" width="${2 * p.r - 5}" height="${2 * p.r - 5}" clip-path="url(#face-${i})" preserveAspectRatio="xMidYMid slice"></image>`
    : `<text class="initial" x="${f(p.x)}" y="${f(p.y)}" font-size="${Math.round(p.r * 0.9)}">${esc([...name][0] ?? '')}</text>`}
      <text class="name" x="${f(x)}" y="${f(y)}" text-anchor="${anchor}">${esc(clip(name, room))}</text>
      <text class="state" x="${f(x)}" y="${f(y + 15)}" text-anchor="${anchor}">${esc(sub)}</text>
    </g>`;
  }).join('');
  const core = `<circle class="core" cx="${cx}" cy="${cy}" r="${R * 0.62}"></circle><circle class="orbit" cx="${cx}" cy="${cy}" r="${R}"></circle>`;
  return `<svg class="graph" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(w.graphLabel(subs.length, names.size))}">
    <defs>${grads}<radialGradient id="core"><stop offset="0" class="core-in"></stop><stop offset="1" class="core-out"></stop></radialGradient></defs>
    ${core}${wires}${dots}</svg>`;
}

const legend = () => `<div class="legend">${['trouble', 'needs_you', 'everything'].map((l) =>
  `<span data-level="${l}"><svg width="28" height="10"><path class="wire" d="M1,5 L27,5"></path></svg>${esc(w.levels[l])}</span>`).join('')}</div>`;

async function drawWatches() {
  const list = $('#watch-list');
  try {
    const all = subscriptions(await g.readData('subscriptions.json'), locale);
    const state = JSON.parse((await g.readData('state.json')) ?? '{}');
    let live = new Map();
    try {
      live = new Map((await g.listAgents({ report: true })).agents.map((a) => [a.agentId,
        { tone: a.presentation?.tone ?? 'none', label: stateLabel(a.presentation?.label ?? 'none', locale), title: a.title, sessionId: a.sessionId }]));
    } catch (e) { g.reportError(`${w.agentsFailed} · ${e.message}`); }
    $('#summary').textContent = w.graphLabel(all.length, new Set(all.flatMap((s) => [s.target, s.to])).size);
    if (all.length) await readFaces([...new Set(all.flatMap((s) => [s.target, s.to]))]);
    $('#graph').innerHTML = all.length
      ? `<div class="canvas">${graphSvg(all, live, state)}</div>${legend()}`
      : `<gugu-empty icon="users"><strong>${w.noWatches}</strong></gugu-empty>`;
    list.innerHTML = all.map((s) => {
      const name = (key) => esc(s.titles[key] || w.unnamed);
      const path = state.paths?.[route(s)];
      const last = path?.revisions.includes(s.revision) && path.delivery;
      const delivery = last ? `<span>${esc(new Date(last.at).toLocaleString(locale))} · ${esc(w.events[last.event])} · ${last.error ? w.failed + ' · ' + esc(last.error) : w.delivered}</span>` : '';
      return `<li data-from="${esc(s.target)}" data-to="${esc(s.to)}"><div><strong>${name('target')} → ${name('to')}</strong>
        <span>${w.by(name('by'))} · ${esc(w.levels[s.level])} · ${esc(w.timeout(s.stuckMinutes))}</span>${delivery}</div>
        <button data-stop="${esc(s.id)}" data-revision="${esc(s.revision)}">${w.cancel}</button></li>`;
    }).join('');
  } catch (e) { list.innerHTML = `<li role="alert">${esc(e.message)}</li>`; }
}

/** Hovering an agent or a row lights its arrows and dims the rest. */
function focusOn(ids) {
  const svg = document.querySelector?.('svg.graph');
  if (!svg) return;
  svg.classList.toggle('focused', Boolean(ids));
  for (const el of svg.querySelectorAll('.edge')) el.classList.toggle('lit', Boolean(ids) && (ids.has(el.dataset.from) || ids.has(el.dataset.to)) && (ids.size === 1 || (ids.has(el.dataset.from) && ids.has(el.dataset.to))));
  for (const el of svg.querySelectorAll('.node')) el.classList.toggle('lit', Boolean(ids) && ids.has(el.dataset.id));
}
document.addEventListener('mouseover', (e) => {
  const at = e.target.closest?.('.node, #watch-list li');
  focusOn(at ? new Set(at.dataset.id ? [at.dataset.id] : [at.dataset.from, at.dataset.to]) : null);
});

document.addEventListener('click', async (e) => {
  const tab = e.target.closest('[role=tab]');
  if (tab) {
    document.querySelectorAll('[role=tab]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    $('#rules').hidden = tab.dataset.view !== 'rules';
    $('#watches').hidden = tab.dataset.view !== 'watches';
    if (tab.dataset.view === 'watches') await drawWatches();
    if (tab.dataset.view === 'rules') await drawRules();
    return;
  }
  if (e.target.closest('#refresh')) return $('#watches').hidden ? drawRules() : drawWatches();
  const action = e.target.closest('[data-stop]');
  if (action) {
    action.disabled = true;
    const result = $('#result');
    try {
      await program(g, 'unwatch', { id: action.dataset.stop, revision: action.dataset.revision });
      result.textContent = w.cancelled;
      await drawWatches();
    } catch (err) { result.textContent = w.actionFailed + ' · ' + err.message; }
    finally { action.disabled = false; }
    return;
  }
  const open = e.target.closest('[data-session]');
  if (open?.dataset.session) g.showSession(open.dataset.session).catch((err) => g.reportError(`${w.openFailed} · ${err.message}`));
});
$('#config').addEventListener('input', () => {
  const cfg = parseConfig($('#config').value);
  $('#errors').innerHTML = cfg.errors.map((x) => `<p role="alert">${x.replace(/[&<>]/g, '')}</p>`).join('');
});

setLanguage((await g.getContext()).locale);
g.onContextChanged(async (next) => {
  if (next.locale === locale) return;
  setLanguage(next.locale);
  $('#result').textContent = '';
  if (!$('#rules').hidden) await drawRules();
  await drawWatches();
});

let watched;
try { watched = JSON.parse((await g.readData('watch.json')) ?? '{}').rulesFile; }
catch { g.reportError(w.settingsFailed); }
if (watched) {
  try {
    rulesFile = await g.files.open(watched);
    g.bind.text($('#config'), rulesFile);
    rulesFile.onChange(() => { if (!$('#rules').hidden) drawRules(); });
  } catch (e) { g.reportError(`${w.rulesFailed} · ${e.message}`); }
}
if (!rulesFile) $('#config').readOnly = true;
await drawWatches();
setInterval(() => {
  if (document.hidden) return;
  if (!$('#watches').hidden) drawWatches();
}, 60e3);

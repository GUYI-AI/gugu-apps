import { defaultConfig, stateLabel, VARIABLES, COUNT_KEYS, parseConfig, lanesOf, scoped, fmtMinutes } from './rules.js';

import { wordsFor } from './words.js';
import { program, subscriptions, route } from './subscriptions.js';

const g = window.gugu;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let rulesFile = null; // the watched rules file, bound to the textarea
let showHidden = false;
let locale, w;
const configText = () => rulesFile?.text ?? defaultConfig(locale);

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

function display(col, value) {
  if (value == null || value === '') return '—';
  if (col === 'idle_minutes') return value <= 0 ? w.now : fmtMinutes(value, locale);
  if (col === 'machine' && value === 'here') return w.here;
  if (typeof value === 'boolean') return value ? w.yes : w.no;
  return value;
}

function cell(col, v) {
  const x = v[col];
  if (x === undefined) return '<td class="dim">—</td>';
  const cls = (col === 'state' || col === 'state_label') && v.state === 'error' || (col === 'failure' && x) ? 'bad'
    : (col === 'state' || col === 'state_label') && v.state === 'needs_user' || (col === 'pending' && x > 0) || (col === 'idle_minutes' && x > 45) ? 'warn' : '';
  return `<td class="${cls}">${esc(display(col, x))}</td>`;
}

async function draw() {
  const cfg = parseConfig(configText());
  let report;
  try { report = await g.listAgents({ report: true }); } catch (e) {
    $('#board').innerHTML = `<p role="alert">${w.agentsFailed} · ${esc(e.message)}</p>`;
    return g.reportError(`listAgents: ${e.message}`);
  }
  const now = Date.now();
  let lanes, fleet;
  try { ({ picked: lanes, fleet } = scoped(lanesOf(report, now), cfg.where, report.unreached.length)); } catch (e) {
    $('#board').innerHTML = `<p role="alert">${esc(e.message)}</p>`;
    return g.reportError(e.message);
  }
  const shown = [];
  let hidden = 0;
  for (const l of lanes) {
    const hide = cfg.hide && cfg.hide.test({ ...fleet, ...l.v }) === true;
    if (hide) hidden++;
    if (!hide || showHidden) {
      // Rule conditions keep their original state_label regardless of the reader's language.
      shown.push({ row: l.row, v: { ...l.v, state_label: stateLabel(l.row.presentation.label, locale) } });
    }
  }
  const groups = new Map();
  for (const l of shown) {
    const k = cfg.group ? l.v[cfg.group] : '';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(l);
  }
  $('#summary').textContent = `${w.summary(fleet.count)} · ${new Date(report.checkedAt ?? now).toLocaleTimeString(locale)}`;
  const head = `<tr>${cfg.columns.map((c) => `<th scope="col">${esc(w.headings[c])}</th>`).join('')}</tr>`;
  const table = (rows) => `<div class="scroll"><table><thead>${head}</thead><tbody>${rows.map((l) =>
    `<tr tabindex="0" data-session="${esc(l.row.sessionId ?? '')}">${cfg.columns.map((c) => cell(c, l.v)).join('')}</tr>`).join('')}</tbody></table></div>`;
  const unreached = report.unreached.length
    ? `<div role="alert"><strong>${w.unreachable}</strong><ul>${report.unreached.map((u) => `<li>${esc(u.label ?? u.deviceId ?? w.remote)} · ${esc(u.detail ?? '')}</li>`).join('')}</ul></div>` : '';
  const devices = report.devices?.length
    ? `<p class="muted">${w.machines} · ${report.devices.map((d) => `${esc(d.label)}${d.online ? '' : w.offline}`).join(' · ')}</p>` : '';
  $('#board').innerHTML = unreached + devices +
    (shown.length ? `<div class="groups">${[...groups].map(([k, rows]) => (cfg.group ? `<h5>${esc(display(cfg.group, k))} · ${rows.length}</h5>` : '') + table(rows)).join('')}</div>`
      : `<gugu-empty icon="users"><strong>${w.empty}</strong></gugu-empty>`) +
    (hidden ? `<p><button id="toggle-hidden">${w.toggle(showHidden, hidden)}</button></p>` : '');
  if (cfg.errors.length) $('#board').insertAdjacentHTML('afterbegin', `<p role="alert">${w.invalid(cfg.errors.length)}</p>`);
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
  $('#sent').innerHTML = (state.sent ?? []).map((s) => `<li><div><strong>${esc(s.rule)}</strong><span>${s.error ? `${w.failed} · ${esc(s.error)}` : esc(w.sent(s.nth))}</span></div><gugu-time datetime="${new Date(s.at).toISOString()}"></gugu-time></li>`).join('')
    || `<li><div><span class="muted">${w.none}</span></div></li>`;
}

async function drawWatches() {
  const list = $('#watch-list');
  try {
    const all = subscriptions(await g.readData('subscriptions.json'), locale);
    const state = JSON.parse((await g.readData('state.json')) ?? '{}');
    list.innerHTML = all.map((s) => {
      const name = (key) => esc(s.titles[key] || w.unnamed);
      const path = state.paths?.[route(s)];
      const last = path?.revisions.includes(s.revision) && path.delivery;
      const delivery = last ? `<span>${esc(new Date(last.at).toLocaleString(locale))} · ${esc(w.events[last.event])} · ${last.error ? w.failed + ' · ' + esc(last.error) : w.delivered}</span>` : '';
      return `<li><div><strong>${name('target')} → ${name('to')}</strong>
        <span>${w.by(name('by'))} · ${esc(w.levels[s.level])} · ${esc(w.timeout(s.stuckMinutes))}</span>${delivery}</div>
        <button data-stop="${esc(s.id)}" data-revision="${esc(s.revision)}">${w.cancel}</button></li>`;
    }).join('') || `<li class="muted">${w.noWatches}</li>`;
  } catch (e) { list.innerHTML = `<li role="alert">${esc(e.message)}</li>`; }
}

document.addEventListener('click', async (e) => {
  const tab = e.target.closest('[role=tab]');
  if (tab) {
    document.querySelectorAll('[role=tab]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    $('#board').hidden = tab.dataset.view !== 'board';
    $('#rules').hidden = tab.dataset.view !== 'rules';
    $('#watches').hidden = tab.dataset.view !== 'watches';
    if (tab.dataset.view === 'watches') await drawWatches();
    if (tab.dataset.view === 'rules') await drawRules();
    return;
  }
  if (e.target.closest('#refresh')) return $('#watches').hidden ? draw() : drawWatches();
  const download = e.target.closest('#radar-zip');
  if (download) {
    e.preventDefault();
    try { await g.openBrowserTab(download.href, { external: true }); }
    catch (err) { $('#result').textContent = w.downloadFailed + ' · ' + err.message; }
    return;
  }
  const action = e.target.closest('#import, [data-stop]');
  if (action) {
    action.disabled = true;
    const result = $('#result');
    try {
      if (action.dataset.stop) {
        await program(g, 'unwatch', { id: action.dataset.stop, revision: action.dataset.revision });
        result.textContent = w.cancelled;
      } else {
        const { added, skipped } = JSON.parse(await program(g, 'import_radar', { snapshot: $('#snapshot').value }));
        result.textContent = w.imported(added, skipped);
        $('#snapshot').value = '';
      }
      await drawWatches();
    } catch (err) { result.textContent = w.actionFailed + ' · ' + err.message; }
    finally { action.disabled = false; }
    return;
  }
  if (e.target.closest('#toggle-hidden')) { showHidden = !showHidden; return draw(); }
  const row = e.target.closest('tr[data-session]');
  if (row?.dataset.session) g.showSession(row.dataset.session).catch((err) => g.reportError(`${w.openFailed} · ${err.message}`));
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
  if (!$('#watches').hidden) await drawWatches();
  if (!$('#rules').hidden) await drawRules();
  await draw();
});

let watched;
try { watched = JSON.parse((await g.readData('watch.json')) ?? '{}').rulesFile; }
catch { g.reportError(w.settingsFailed); }
if (watched) {
  try {
    rulesFile = await g.files.open(watched);
    g.bind.text($('#config'), rulesFile);
    rulesFile.onChange(() => { drawRules(); draw(); });
  } catch (e) { g.reportError(`${w.rulesFailed} · ${e.message}`); }
}
if (!rulesFile) $('#config').readOnly = true;
await draw();
setInterval(() => {
  if (document.hidden) return;
  if (!$('#board').hidden) draw();
  if (!$('#watches').hidden) drawWatches();
}, 60e3);

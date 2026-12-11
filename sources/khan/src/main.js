import { DEFAULT_CONFIG, VARIABLES, COUNT_KEYS, parseConfig, lanesOf, scoped, fmtMinutes } from './rules.js';

const g = window.gugu;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let rulesFile = null; // the watched rules file, bound to the textarea
let showHidden = false;
const configText = () => rulesFile?.text ?? DEFAULT_CONFIG;

function cell(col, v) {
  const x = v[col];
  if (col === 'idle_minutes') return `<td class="${x === undefined ? 'dim' : x > 45 ? 'warn' : ''}">${fmtMinutes(x)}</td>`;
  if (x === undefined) return '<td class="dim">—</td>';
  const cls = (col === 'state' || col === 'state_label') && v.state === 'error' || (col === 'failure' && x) ? 'bad'
    : (col === 'state' || col === 'state_label') && v.state === 'needs_user' || (col === 'pending' && x > 0) ? 'warn' : '';
  return `<td class="${cls}">${esc(String(x))}</td>`;
}

async function draw() {
  const now = Date.now();
  const cfg = parseConfig(configText());
  let report;
  try { report = await g.listAgents({ report: true }); } catch (e) {
    $('#board').innerHTML = `<p role="alert">读不到 agent：${esc(e.message)}</p>`;
    return g.reportError(`listAgents: ${e.message}`);
  }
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
    if (!hide || showHidden) shown.push(l);
  }
  const groups = new Map();
  for (const l of shown) {
    const k = cfg.group ? String(l.v[cfg.group] ?? '—') : '';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(l);
  }
  $('#summary').textContent = `${fleet.count.total} 个 agent · 运行中 ${fleet.count.running} · 后台 ${fleet.count.parked} · 等你 ${fleet.count.needs_user} · 出错 ${fleet.count.error} · ${new Date(report.checkedAt ?? now).toLocaleTimeString()}`;
  const head = `<tr>${cfg.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>`;
  const table = (rows) => `<div class="scroll"><table><thead>${head}</thead><tbody>${rows.map((l) =>
    `<tr tabindex="0" data-session="${esc(l.row.sessionId ?? '')}">${cfg.columns.map((c) => cell(c, l.v)).join('')}</tr>`).join('')}</tbody></table></div>`;
  const unreached = report.unreached.length
    ? `<div role="alert"><strong>读不到的机器</strong><ul>${report.unreached.map((u) => `<li>${esc(u.label ?? u.deviceId ?? '远端列表')} · ${esc(u.detail ?? '')}</li>`).join('')}</ul></div>` : '';
  const devices = report.devices?.length
    ? `<p class="muted">机器：${report.devices.map((d) => `${esc(d.label)}${d.online ? '' : '（离线）'}`).join(' · ')}</p>` : '';
  $('#board').innerHTML = unreached + devices +
    (shown.length ? `<div class="groups">${[...groups].map(([k, rows]) => (cfg.group ? `<h5>${esc(k)} · ${rows.length}</h5>` : '') + table(rows)).join('')}</div>`
      : '<gugu-empty icon="users"><strong>没有要看的车道</strong></gugu-empty>') +
    (hidden ? `<p><button id="toggle-hidden">${showHidden ? '收起' : '显示'}按 hide 藏起的 ${hidden} 条</button></p>` : '');
  if (cfg.errors.length) $('#board').insertAdjacentHTML('afterbegin', `<p role="alert">规则有 ${cfg.errors.length} 处读不懂，见「规则」页</p>`);
}

async function drawRules() {
  const cfg = parseConfig($('#config').value);
  $('#errors').innerHTML = cfg.errors.map((e) => `<p role="alert">${esc(e)}</p>`).join('');
  $('#vars').textContent = `${Object.keys(VARIABLES).filter((k) => !k.startsWith('count.')).join(' · ')} · count.{${COUNT_KEYS.join(', ')}}`;
  const state = JSON.parse((await g.readData('state.json')) ?? '{}');
  $('#saved').textContent = [
    rulesFile ? `规则文件：${rulesFile.entry.name}，改了即刻生效` : '还没有规则文件：让 agent 把一个群里的 .txt 交给 khan__watch',
    state.lastTick ? `上次巡查 ${new Date(state.lastTick.at).toLocaleTimeString()}，${state.lastTick.agents} 个 agent` : '还没巡查过',
    state.lastError ? `上次出错：${state.lastError.message}` : '',
  ].filter(Boolean).join(' · ');
  $('#sent').innerHTML = (state.sent ?? []).map((s) => `<li><div><strong>${esc(s.rule)}</strong><span>${s.error ? `没送到：${esc(s.error)}` : `已叫醒（第 ${s.nth} 次）`}</span></div><gugu-time datetime="${new Date(s.at).toISOString()}"></gugu-time></li>`).join('')
    || '<li><div><span class="muted">还没有触发过</span></div></li>';
}

document.addEventListener('click', async (e) => {
  const tab = e.target.closest('[role=tab]');
  if (tab) {
    document.querySelectorAll('[role=tab]').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
    $('#board').hidden = tab.dataset.view !== 'board';
    $('#rules').hidden = tab.dataset.view !== 'rules';
    if (tab.dataset.view === 'rules') await drawRules();
    return;
  }
  if (e.target.closest('#refresh')) return draw();
  if (e.target.closest('#toggle-hidden')) { showHidden = !showHidden; return draw(); }
  const row = e.target.closest('tr[data-session]');
  if (row?.dataset.session) g.showSession(row.dataset.session).catch((err) => g.reportError(`打不开这个会话：${err.message}`));
});
$('#config').addEventListener('input', () => {
  const cfg = parseConfig($('#config').value);
  $('#errors').innerHTML = cfg.errors.map((x) => `<p role="alert">${x.replace(/[&<>]/g, '')}</p>`).join('');
});

let watched;
try { watched = JSON.parse((await g.readData('watch.json')) ?? '{}').rulesFile; }
catch { g.reportError('读不到盯梢设置，看板先用默认规则。'); }
if (watched) {
  try {
    rulesFile = await g.files.open(watched);
    g.bind.text($('#config'), rulesFile);
    rulesFile.onChange(() => { drawRules(); draw(); });
  } catch (e) { g.reportError(`打不开规则文件：${e.message}`); }
}
if (!rulesFile) { $('#config').value = DEFAULT_CONFIG; $('#config').readOnly = true; }
await draw();
setInterval(() => { if (!document.hidden && !$('#board').hidden) draw(); }, 60e3);

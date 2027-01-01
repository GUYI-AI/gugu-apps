import { sprite, bar } from './pixel-kit.js'
import { agentCounts, folderKey, inFocus, isRecent, selectedTargets, short, sourceHomes } from './scope.js'
import { gitInstallHint, wordsFor } from './words.js'

const g = window.gugu
const root = document.getElementById('app')
let ctx = await g.getContext()
const langOf = (locale) => String(locale ?? '').startsWith('zh') ? 'zh' : 'en'
let t = wordsFor(langOf(ctx.locale))
document.title = t.app
root.querySelector('[role=status]').textContent = t.loading

const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const k = (tokens) => `${(tokens / 1000).toFixed(1)}k`
const size = (bytes) => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : bytes >= 10240 ? `${Math.round(bytes / 1024)} KB` : t.bytes(bytes)
// A folder as Claude Code names its record of it, and as tools.js names its findings file.
const slug = (folder) => folder.replace(/[^A-Za-z0-9]/g, '-')
const icon = (name) => `<gugu-icon name="${name}"></gugu-icon>`
const LIMIT = { lines: 200, chars: 25000, codex: 32768 }

function ago(at) {
  const minutes = Math.floor((Date.now() - Date.parse(at)) / 60000)
  return minutes < 1 ? t.ago.now : minutes < 60 ? t.ago.minutes(minutes) : minutes < 1440 ? t.ago.hours(Math.floor(minutes / 60)) : t.ago.days(Math.floor(minutes / 1440))
}
const dayWord = (day) => day === new Date().toLocaleDateString('sv') ? t.ago.today : day.slice(5).replace('-', '/')

/* ── What is kept: everything the page shows is read from the App's data folder, written when a script ran or an agent answered ── */
const readJson = async (file, otherwise) => { const text = await g.readData(file); return text === null ? otherwise : JSON.parse(text) }
const writeJson = (file, value) => g.writeData(file, `${JSON.stringify(value, null, 2)}\n`)
const jsonIn = async (dir) => Promise.all((await g.listData(dir).catch(() => [])).filter((entry) => entry.kind === 'file' && entry.path.endsWith('.json')).map((entry) => readJson(entry.path, null)))

const state = { view: 'home', folder: null, target: 'here', menu: false, all: false, history: false, busy: new Map(), error: '' }
const data = { scripts: [], stats: '', approved: {}, names: [], self: null, devices: [], readings: {}, findings: {}, away: {}, decisions: {}, agents: new Map() }

/** The finder scripts: the two of the bundle, and those an agent saved (one of the same id replaces the bundle's). */
async function loadScripts() {
  const bundled = await Promise.all([['claude-code', 'Claude Code'], ['codex', 'Codex']].map(async ([id, name]) => ({ id, name, script: await (await fetch(`finders/${id}.sh`)).text() })))
  const saved = (await jsonIn('scripts')).filter(Boolean)
  data.stats = await (await fetch('finders/stats.sh')).text()
  // A saved script of a bundled id takes that one's place; the others follow.
  data.scripts = [...bundled.map((one) => saved.find((other) => other.id === one.id) ?? one), ...saved.filter((one) => !bundled.some((other) => other.id === one.id))]
}
/** What the host is asked to run, and the person to enable: the finder, then Context's own counting, as one text. */
const whole = (script) => `{\n${script.script}\n} | {\n${data.stats}\n}\n`
const enabled = (script) => data.approved[script.id] === whole(script)
const runnable = (script) => data.approved[script.id] !== undefined

async function load() {
  await loadScripts()
  const [approved, names, decisions, scope, report] = await Promise.all([
    readJson('approved.json', {}), readJson('ssh-names.json', []), readJson('decisions.json', {}), readJson('scope.json', { folders: {}, targets: null }),
    g.listAgents({ report: true }).catch(error => {
      state.error = t.error(error.message)
      return { agents: [], devices: [] }
    }),
  ])
  Object.assign(data, { approved, names, decisions, scope, counts: agentCounts(report), self: (report.devices ?? []).find((device) => device.thisMachine) ?? null, devices: (report.devices ?? []).filter((device) => !device.thisMachine) })
  data.agents = new Map((report.agents ?? []).map((agent) => [agent.agentId, agent.title]))
  data.readings = {}
  for (const target of targets()) {
    const readings = (await jsonIn(`readings/${target.key}`)).filter(Boolean)
    if (readings.length) data.readings[target.key] = Object.fromEntries(readings.map((reading) => [reading.script, reading]))
  }
  // A folder's findings are kept on the machine the folder is on (tools.js `keep`): this computer's here, another
  // device's asked of Context installed there. What an agent saved is shown as it is, with what it left out filled in.
  const shown = (finding) => ({ ...finding, items: (finding.items ?? []).map((item, index) => ({ ...item, id: item.id ?? String(index + 1), sources: (item.sources ?? []).map((source) => ({ ...source, when: source.when ?? source.date })) })) })
  data.findings = {}
  data.away = {}
  for (const finding of (await jsonIn('findings')).filter(Boolean)) data.findings[`here:${slug(finding.folder)}`] = shown(finding)
  await Promise.all(targets().filter((target) => target.on?.startsWith('device:') && data.readings[target.key]).map(async (target) => {
    try {
      const answer = await g.callProgram('kept', {}, { device: target.on })
      if (answer.isError) throw new Error(answer.content?.find((part) => part.type === 'text')?.text ?? '')
      for (const finding of JSON.parse(answer.content.find((part) => part.type === 'text').text).findings ?? []) data.findings[`${target.key}:${slug(finding.folder)}`] = shown(finding)
    } catch (error) { data.away[target.key] = error.message }
  }))
}

/** Where a script can run: this computer, the person's other devices, and the ssh names they typed. `on` is what `runScript` takes. */
function targets() {
  return [
    { key: 'here', name: t.here, online: true, device: data.self ? `device:${data.self.deviceId}` : undefined },
    ...data.devices.map((device) => ({ key: slug(device.deviceId), on: `device:${device.deviceId}`, device: `device:${device.deviceId}`, name: device.label, online: device.online })),
    ...data.names.map((name) => ({ key: `ssh-${slug(name)}`, on: `ssh:${name}`, name, online: true, ssh: true })),
  ]
}
const named = (target) => `${esc(target.name)}${target.ssh ? '<span class="ssh">ssh</span>' : ''}`
const targetOf = (key) => {
  const target = targets().find((one) => one.key === key)
  if (!target) throw new Error(t.targetGone)
  return target
}
const selected = () => selectedTargets(targets(), data.scope.targets, data.readings)
const agentCount = (target) => data.counts.get(target.device?.slice('device:'.length)) ?? 0

async function setScope(patch) {
  const scope = { ...data.scope, ...patch }
  await writeJson('scope.json', scope)
  data.scope = scope
  state.all = false
}

function computers() {
  const chosen = selected().map(one => one.key)
  const devices = targets().sort((a, b) => agentCount(b) - agentCount(a))
  return `<nav class="crumb"><button type="button" class="link" data-do="home">${t.back}</button><span>/</span>${t.computers}</nav>
    <h2>${t.computers}</h2><p class="muted">${t.scopeNote}</p>
    <form data-form="computers"><div class="box computers">${devices.map(target => {
      const count = agentCount(target)
      return `<label><input type="checkbox" name="target" value="${esc(target.key)}" ${chosen.includes(target.key) ? 'checked' : ''}>
        <span>${named(target)}</span><small>${target.online ? count ? t.agentsOn(count) : '' : t.offline}</small></label>`
    }).join('')}</div>
    <div class="bar"><button type="button" class="link" data-do="pipes">${t.pipelines}</button><span class="grow"></span>
      <button type="button" data-do="home">${t.cancelScope}</button><button class="primary" type="submit">${t.saveScope}</button></div></form>`
}

/* ── Running: the host runs an enabled text with bash -s; the page only parses what came back ── */
// An eighth column is the folder a session started in, when its finder gave one (stats.sh).
const parse = (stdout) => stdout.split('\n').filter(Boolean).map((line) => line.split('\t')).filter((cells) => cells.length === 7 || cells.length === 8)
  .map(([kind, file, bytes, lines, chars, day, tokens, folder]) => ({ kind, file, bytes: Number(bytes), lines: lines === '-' ? null : Number(lines), chars: /^\d+$/.test(chars) ? Number(chars) : chars === '-' ? null : '?', day, tokens: /^\d+$/.test(tokens) ? Number(tokens) : null, ...(folder ? { folder } : {}) }))

async function run(target, script) {
  const busy = `${target.key}/${script.id}`
  state.busy.set(busy, true)
  draw()
  const started = Date.now()
  const reading = { script: script.id, at: new Date().toISOString(), rows: data.readings[target.key]?.[script.id]?.rows ?? [], foundAt: data.readings[target.key]?.[script.id]?.foundAt }
  try {
    const answer = await g.runScript(whole(script), target.on ? { on: target.on } : undefined)
    if (answer.ended === 'exit' && answer.code === 0) Object.assign(reading, { rows: parse(answer.stdout), foundAt: reading.at, ms: Date.now() - started, problem: undefined })
    else reading.problem = answer.ended !== 'exit' ? t.stopped[answer.ended] : answer.code === 255 ? answer.stderr.trim().split('\n').pop() : `${t.exited(answer.code)} ${answer.stderr.trim().split('\n').pop() ?? ''}`.trim()
    reading.unreachable = answer.ended === 'exit' && answer.code === 255
  } catch (error) {
    // Refused: the text is not one the person enabled (a reinstall forgets them), so it waits again.
    if (error.code === 'denied') { delete data.approved[script.id]; await writeJson('approved.json', data.approved) }
    reading.problem = error.message
    reading.unreachable = target.key !== 'here' && error.code === 'unavailable'
  }
  ;(data.readings[target.key] ??= {})[script.id] = reading
  await writeJson(`readings/${target.key}/${script.id}.json`, reading)
  state.busy.delete(busy)
  draw()
}
// Only explicitly selected machines (or the original set before the first selection).
const checkAgain = () => Promise.all(selected().filter(target => target.online).map(async (target) => {
  for (const script of data.scripts.filter(runnable)) await run(target, { ...script, script: scriptEnabled(script) })
}))
// What runs is the text the person enabled, even while a newer one waits.
const scriptEnabled = (script) => enabled(script) ? script.script : data.approved[script.id].slice(2, data.approved[script.id].indexOf('\n} | {\n'))

async function enable(scripts, destinations = [targetOf(state.target)]) {
  if (!g.approveScripts) { state.error = t.notSupported; return draw() }
  const answer = await g.approveScripts(scripts.map((script) => ({ name: script.name, script: whole(script) })))
  if (!answer.approved) return
  for (const script of scripts) data.approved[script.id] = whole(script)
  await writeJson('approved.json', data.approved)
  await Promise.all(destinations.filter(target => target.online).map(async target => {
    for (const script of scripts) await run(target, script)
  }))
}

/* ── What the readings say: folders, each with its tasks, its newest session's start, and its memory indexes ── */
const dirOf = (file) => file.slice(0, file.lastIndexOf('/'))

function folders(targetsToRead = targets()) {
  const found = new Map()
  for (const target of targetsToRead) {
    const reading = data.readings[target.key]
    if (!reading) continue
    const rows = Object.values(reading).flatMap((one) => one.rows.map((row) => ({ ...row, script: one.script })))
    // Where each recorded folder is, when it still exists; a folder that is gone keeps the name its record has.
    const places = new Map(rows.filter((row) => row.kind === 'folder').map((row) => [slug(row.file), row.file]))
    for (const row of rows) {
      // A row names its folder (a Codex session), or Claude Code's record of the folder is in its path.
      const record = row.folder ? null : row.file.match(/^(.*)\/projects\/([^/]+)\/(?:memory(?:\/MEMORY\.md)?|[^/]+\.jsonl)$/)
      if (!row.folder && !record) continue
      const folder = row.folder ?? places.get(record[2]) ?? record[2], where = short(folder)
      // @@@row-per-machine - one row is one folder on one machine: `~` here and `~` on another machine are two homes.
      const key = folderKey(target, folder)
      const entry = found.get(key) ?? found.set(key, { key, where, folder, target, name: row.folder || places.has(record[2]) ? where.split('/').filter(Boolean).pop() ?? where : where.replace(/^-(?:home|Users)-[^-]+-/, ''), heat: 0, start: null, memory: [], on: new Map() }).get(key)
      const here = entry.on.get(target.key) ?? entry.on.set(target.key, { target, at: reading[row.script].foundAt, rows: [] }).get(target.key)
      here.rows.push({ ...row, account: record?.[1] })
      if (row.kind === 'session' && isRecent(row, reading[row.script].foundAt)) entry.heat += 1
      if (row.kind === 'latest-session' && row.tokens !== null && (!entry.start || row.day > entry.start.day)) entry.start = row
      if (row.kind === 'memory-index') entry.memory.push(row)
    }
    // The rule files a session in that folder starts with: the folder's own and those of the folders above it.
    for (const entry of found.values()) {
      const here = entry.on.get(target.key)
      if (here) here.rules = rows.filter((row) => row.kind === 'global-rule' || (row.kind === 'folder-rule' && `${entry.folder}/`.startsWith(`${dirOf(row.file)}/`)))
    }
  }
  return [...found.values()].sort((a, b) => b.heat - a.heat || fullness(b) - fullness(a) || a.key.localeCompare(b.key))
}
const ratio = (row) => Math.max((row.lines ?? 0) / LIMIT.lines, typeof row.chars === 'number' ? row.chars / LIMIT.chars : 0)
const fullest = (entry) => entry.memory.reduce((best, row) => !best || ratio(row) > ratio(best) ? row : best, null)
const fullness = (entry) => { const row = fullest(entry); return row ? ratio(row) : 0 }
const split = (text) => text.replace(/^(\S+) (.*)$/, '$1 <small>$2</small>')
const written = (row) => typeof row.chars === 'number' && row.chars / LIMIT.chars >= row.lines / LIMIT.lines ? t.chars(row.chars) : t.lines(row.lines)
// Ten cells; anything written lights at least one.
const cells = (value) => value > 0 ? Math.min(10, Math.max(1, Math.round(value * 10))) : 0
const who = (id) => data.agents.get(id) ?? t.agent
// Where a folder's findings are kept: its machine's (an ssh name has no Context there: this computer keeps them).
const fkey = (entry) => `${entry.target.ssh ? 'here' : entry.target.key}:${slug(entry.folder)}`
// The item an agent's words give its tools: the folder's machine and the folder (tools.js `itemOf`). An ssh name's are kept here.
function itemOf(entry) {
  const device = entry.target.ssh || entry.target.key === 'here' ? data.self?.deviceId : entry.target.on.slice('device:'.length)
  if (!device) throw new Error(t.noSelf)
  return `device:${device} ${entry.folder}`
}
const waitingItems = (entry) => (data.findings[fkey(entry)]?.items ?? []).filter((item) => item.state !== 'fixed' && data.decisions[`${fkey(entry)}/${item.id}`] !== 'skip')

function look(entry) {
  const finding = data.findings[fkey(entry)]
  const waiting = waitingItems(entry)
  if (waiting.length) return [t.lookFound(waiting[0].title, waiting.length - 1), 'warn']
  const row = fullest(entry)
  if (row && ratio(row) >= 0.9) return [typeof row.chars === 'number' && row.chars / LIMIT.chars >= row.lines / LIMIT.lines ? t.lookNear(Math.max(0, LIMIT.chars - row.chars)) : t.lookNearLines(Math.max(0, LIMIT.lines - row.lines)), 'warn']
  return finding?.status === 'done' ? [t.lookClear, 'quiet'] : [t.lookNever, 'quiet']
}
const pill = (name, note, old) => `<span class="pill">${icon('monitor')}${name}<span class="h${old ? ' old' : ''}">${esc(note)}</span></span>`
const pills = (entry) => [...entry.on.values()].map(({ target, at }) => pill(named(target), at ? ago(at) : '', at && Date.now() - Date.parse(at) > 7 * 86400000)).join('')

/* ── Home ── */
function home() {
  const machines = selected(), entries = folders(machines)
  const recent = entries.filter(entry => inFocus(entry, data.scope.folders))
  const list = state.history ? entries : recent
  const waiting = data.scripts.filter((script) => !enabled(script)).length
  const pipesButton = `<button type="button" data-do="pipes">${t.pipelines}${waiting ? `<span class="tag wait">${t.waitingCount(waiting)}</span>` : ''}</button>`
  const readings = machines.map(target => Object.values(data.readings[target.key] ?? {}))
  const checked = readings.flatMap(rows => rows.map(reading => reading.foundAt)).filter(Boolean).sort().pop()
  const measured = readings.filter(rows => rows.some(reading => reading.foundAt)).length
  const other = targets().filter(target => target.online && agentCount(target) && !machines.some(one => one.key === target.key)).length
  const header = `<header class="bar"><h1>${t.app}</h1><span class="sub">${checked ? t.summary(list.length, measured, ago(checked)) : ''}</span><span class="grow"></span>
    <button type="button" data-do="computers" ${state.busy.size ? 'disabled' : ''}>${icon('monitor')} ${t.choose(machines.length)}</button>${pipesButton}
    <button type="button" class="primary" data-do="check" ${state.busy.size || !machines.some(target => target.online) ? 'disabled' : ''}>${checked ? t.recheck : t.check}</button></header>
    ${running()}${failures(machines)}
    ${other ? `<p class="scope-note"><button type="button" class="link" data-do="computers">${t.unselected(other)}</button></p>` : ''}
    ${machines.some(target => !target.online) ? `<p class="muted">${t.cachedOnly}</p>` : ''}
    ${data.scripts.some(script => runnable(script) && !enabled(script)) ? `<div class="note wait"><span>${t.updateFinder}</span><button type="button" data-do="pipes">${t.pipelines}</button></div>` : ''}`
  if (!checked && !waiting && readings.some(rows => rows.some(row => row.problem))) return header
  if (!checked) return `${header}<div class="empty"><h3>${t.empty}</h3><p>${t.emptyBody}</p></div>`
  const started = list.filter((entry) => entry.start).sort((a, b) => b.start.day.localeCompare(a.start.day))[0]
  const full = list.filter((entry) => entry.memory.length).sort((a, b) => fullness(b) - fullness(a))[0]
  const total = list.reduce((sum, entry) => sum + entry.heat, 0), top = Math.max(1, ...list.map((entry) => entry.heat))
  const shown = state.all ? list : list.slice(0, 8)
  const row = (entry) => { const [text, tone] = look(entry), memory = fullest(entry)
    return `<button type="button" class="prow" data-folder="${esc(entry.key)}">
      <span class="who">${sprite(entry.name).outerHTML}<div><div class="name">${esc(entry.name)}</div><div class="path" title="${esc(entry.folder)}">${esc(entry.folder)}</div></div></span>
      <span class="todo"><div class="txt ${tone}">${esc(text)}</div><div class="pills">${pills(entry)}</div></span>
      <span class="metric"><b>${t.heat(entry.heat)}</b>${bar('hot', Math.ceil(entry.heat / top * 10)).outerHTML}</span>
      <span class="metric">${entry.start ? `<b>${k(entry.start.tokens)}</b><span>${t.startOf(dayWord(entry.start.day))}</span>` : ''}</span>
      <span class="metric ${memory && ratio(memory) >= 0.7 ? 'yellow' : ''}"><b>${memory ? written(memory) : t.noMemory}</b>${memory ? bar('capacity', cells(ratio(memory))).outerHTML : ''}</span></button>` }
  const view = `${header}
    <div class="scope"><div class="switch" role="group" aria-label="${t.folders}">
      <button type="button" data-do="focus" aria-pressed="${!state.history}">${t.focus} · ${recent.length}</button>
      <button type="button" data-do="history" aria-pressed="${state.history}">${t.history} · ${entries.length}</button>
    </div><small>${state.history ? t.historyNote : t.focusNote}</small></div>`
  if (!list.length) return `${view}<div class="empty"><h3>${t.noRecent}</h3>${entries.length ? `<button type="button" data-do="history">${t.history}</button>` : ''}</div>`
  return `${view}
    <div class="tiles">
      <div class="tile"><div class="k">${t.tileStart}</div><div class="v">${started ? k(started.start.tokens) : '—'}</div><div class="n">${started ? t.tileStartNote(esc(started.name), dayWord(started.start.day)) : t.tileStartNone}</div></div>
      <div class="tile"><div class="k">${t.tileMemory}</div><div class="v ${full && fullness(full) >= 0.7 ? 'yellow' : ''}">${full ? split(written(fullest(full))) : '—'}</div><div class="n">${full ? t.tileMemoryNote(esc(full.name)) : t.tileMemoryNone}</div>${full ? bar('capacity', cells(fullness(full))).outerHTML : ''}</div>
      <div class="tile"><div class="k">${t.tileHeat}</div><div class="v">${total} <small>${t.times}</small></div><div class="n">${t.tileHeatNote(list.filter((entry) => entry.heat).length)}</div></div>
    </div>
    <div class="sect">${t.folders} <small>${t.byHeat}</small></div>
    <div class="plist"><div class="phead"><span>${t.colFolder}</span><span>${t.colLook}</span><span>${t.colHeat}</span><span>${t.colStart}</span><span>${t.colMemory}</span></div>${shown.map(row).join('')}</div>
    ${list.length > shown.length ? `<p class="muted">${t.more(list.length - shown.length)} <button type="button" class="link" data-do="all">${t.showAll}</button></p>` : ''}`
}
/** A script that did not finish (stopped at the host's limit, exited, unreachable) is said, never shown as no folders. */
function failures(machines) {
  const notes = machines.flatMap((target) => Object.values(data.readings[target.key] ?? {}).filter((reading) => reading.problem && !state.busy.has(`${target.key}/${reading.script}`)).map((reading) => {
    const script = data.scripts.find((one) => one.id === reading.script)
    const detail = esc(gitInstallHint(reading.problem, t, t.retry)) || `${esc(reading.problem)}<br>${reading.foundAt ? esc(t.scanKept(ago(reading.foundAt))) : t.scanNone}`
    return `<div class="note bad" role="alert"><span><strong>${esc(t.scanFailed(script?.name ?? reading.script, target.name))}</strong>${detail}</span>${script && target.online ? `<button type="button" data-retry="${esc(`${target.key}/${script.id}`)}">${t.retry}</button>` : ''}</div>`
  }))
  return notes.join('')
}
/** Which machines are still running which script, while any is. */
function running() {
  if (!state.busy.size) return ''
  const rows = targets().filter((target) => [...state.busy.keys()].some((key) => key.startsWith(`${target.key}/`)))
    .map((target) => `<li class="now"><span class="dot"><span class="spin"></span></span>${named(target)}<small>${data.scripts.filter((script) => state.busy.has(`${target.key}/${script.id}`)).map((script) => esc(script.name)).join(' · ')}</small></li>`)
  return `<div class="card run"><ol>${rows.join('')}</ol><div class="foot"><span class="grow">${t.runNote}</span></div></div>`
}

/* ── A folder ── */
function folder() {
  const entry = folders().find((one) => one.key === state.folder)
  if (!entry) { state.view = 'home'; return home() }
  const memory = fullest(entry), others = entry.memory.filter((row) => row !== memory)
  return `<nav class="crumb"><button type="button" class="link" data-do="home">${t.back}</button><span>/</span><span>${esc(entry.name)}</span></nav>
    <div class="hero">${sprite(entry.name, 48).outerHTML}<div><h1>${esc(entry.name)}</h1><div class="path" title="${esc(entry.folder)}">${esc(entry.folder)}</div><div class="pills">${pills(entry)}</div></div></div>
    <div class="tiles">
      <div class="tile"><div class="k">${t.heatTile}</div><div class="v">${entry.heat} <small>${t.tasks}</small></div>${bar('hot', Math.min(10, entry.heat), { big: true }).outerHTML}</div>
      <div class="tile"><div class="k">${t.tileStart}</div><div class="v">${entry.start ? k(entry.start.tokens) : '—'}</div><div class="n">${entry.start ? t.startOf(dayWord(entry.start.day)) : t.tileStartNone}</div></div>
      <div class="tile"><div class="k">${t.memoryTile}</div><div class="v ${memory && ratio(memory) >= 0.7 ? 'yellow' : ''}">${memory ? split(written(memory)) : '—'}</div><div class="n">${memory ? `${others.length ? t.memoryTwo(written(others[0])) : ''}${t.memoryNote}` : t.tileMemoryNone}</div>${memory ? bar('capacity', cells(ratio(memory)), { big: true }).outerHTML : ''}</div>
    </div>
    <div class="scope"><span class="muted">${t.visibleIn(inFocus(entry, data.scope.folders))}</span>
      <button type="button" data-do="toggle">${inFocus(entry, data.scope.folders) ? t.hide : t.pin}</button>
      ${Object.hasOwn(data.scope.folders, entry.key) ? `<button type="button" class="link" data-do="reset">${t.automatic}</button>` : ''}</div>
    ${deep(entry)}
    <details class="fold"><summary>${t.files} <small>${t.filesNote}</small></summary>${loads(entry)}</details>`
}

/** What only reading can find: asked of an agent, and shown from what it saved. Nothing here is counted by the page. */
function deep(entry) {
  const key = fkey(entry), finding = data.findings[key]
  const head = (note) => `<div class="sect">${t.deep} <small>${esc(note)}</small></div>`
  if (finding?.status === 'checking') return `${head(t.checking)}<div class="card run"><div class="who"><span class="spin"></span><strong>${esc(t.checkingBy(who(finding.by)))}</strong><small>${ago(finding.at)}</small></div>
    <ol><li class="now"><span class="dot"><span class="spin"></span></span>${esc(finding.step ?? '')}</li></ol><div class="foot"><span class="grow">${t.checkingNote}</span></div></div>`
  if (finding?.status === 'done') {
    const item = (one) => { const decided = one.state === 'fixed' ? 'fixed' : data.decisions[`${key}/${one.id}`]
      const acts = decided === 'fixed' ? `<span class="res ok">${icon('check')}${esc(t.fixed(one.snapshot ?? 'snapshots/'))}</span>`
        : decided === 'asked' ? `<span class="res"><span class="spin"></span> ${t.asked}</span>`
        : decided === 'skip' ? `<span class="res">${t.skipped}</span><button type="button" class="link" data-decide="" data-item="${esc(one.id)}">${t.undo}</button>`
        : `<button type="button" data-decide="skip" data-item="${esc(one.id)}">${t.skip}</button><button type="button" class="primary" data-decide="asked" data-item="${esc(one.id)}">${t.fixIt}</button>`
      return `<li class="${decided === 'skip' ? 'skip' : ''}"><h4>${esc(one.title)}</h4>
        <div class="srcs">${one.sources.map((source) => `<div><span class="path">${esc(short(source.file))}${source.when ? `（${esc(source.when)}）` : ''}</span><blockquote>${esc(source.quote)}</blockquote></div>`).join('')}</div>
        <dl><dt>${t.why}</dt><dd>${esc(one.why)}</dd><dt>${t.fix}</dt><dd>${esc(one.fix)}</dd></dl><div class="acts"><span class="grow"></span>${acts}</div></li>` }
    return head(t.checkedBy(who(finding.by), ago(finding.at), typeof finding.read === 'number' ? finding.read : 0, finding.tokens ? k(finding.tokens) : '')) + Object.entries(t.kinds).map(([kind, name]) => {
      const items = (finding.items ?? []).filter((one) => one.kind === kind)
      return `<div class="box deep"><div class="khead"><strong>${name}</strong><span>${items.length ? t.places(items.length) : t.none}</span></div>${items.length ? `<ul class="reads">${items.map(item).join('')}</ul>` : ''}</div>` }).join('')
      + `<div class="foot" style="border:0"><span class="grow">${t.fixNote}</span><button type="button" data-do="ask">${t.again}</button></div>`
  }
  const folderRows = [...entry.on.values()].flatMap((here) => here.rows.filter((row) => row.kind === 'memory-folder'))
  const files = folderRows.reduce((sum, row) => sum + (row.lines ?? 0), 0), bytes = folderRows.reduce((sum, row) => sum + row.bytes, 0)
  // Roughly: a token for every 3.6 bytes of the memory, and what a session there starts with.
  const tokens = Math.round((bytes / 3.6 + (entry.start?.tokens ?? 0)) / 1000) * 1000
  const away = data.away[entry.target.key]
  return `${head(finding?.status === 'failed' ? `${t.failed}：${finding.note ?? ''}` : t.never)}${away ? `<div class="note bad" role="alert"><span><strong>${esc(t.away(entry.target.name))}</strong>${esc(away)}</span></div>` : ''}<div class="box deep"><div class="ask"><div><strong>${t.askTitle}</strong><p>${t.askBody}</p>${files ? `<p class="cost">${t.cost(k(tokens), files, size(bytes))}</p>` : ''}</div>
      <button type="button" class="primary" data-do="ask">${t.askButton}</button></div>
    <ul class="kinds">${Object.values(t.kinds).map((name) => `<li><span>${name}</span><span class="muted">${t.never}</span></li>`).join('')}</ul></div>`
}

/** Every file a session in this folder reads at the start, by machine and account: how much it holds, how much of it is read. */
function loads(entry) {
  const part = (name, where, amount, limit, state) => `<li><div class="what"><b>${esc(name)}</b><span class="p">${esc(where)}</span></div><div class="size">${amount}</div><div class="cap2">${limit}${state ? `<span class="${state[1]}">${state[0]}</span>` : ''}</div></li>`
  const amount = (row) => [size(row.bytes), row.lines === null ? '' : t.linesOf(row.lines), row.chars === '?' ? t.charsUnknown : row.chars === null ? '' : t.charsOf(row.chars)].filter(Boolean).join(' · ')
  const groups = []
  for (const { target, at, rows, rules = [] } of entry.on.values()) {
    for (const account of new Set(rows.filter((row) => row.account).map((row) => row.account))) {
      const mine = rows.filter((row) => row.account === account)
      const read = [...rules.filter((row) => row.script === 'claude-code' && (row.kind !== 'global-rule' || row.file.startsWith(`${account}/`))), ...mine.filter((row) => row.kind === 'memory-index')]
      const list = read.map((row) => part(t.kind[row.kind] ?? row.kind, short(row.file), amount(row), row.kind === 'memory-index' ? t.limitIndex : t.limitNone, row.kind === 'memory-index' ? (ratio(row) > 1 ? [t.cut, 'near'] : [t.fits, 'fine']) : null))
      for (const row of mine.filter((one) => one.kind === 'memory-folder')) list.push(part(t.kind['memory-folder'], short(row.file), `${t.filesCount(row.lines)} · ${size(row.bytes)}`, t.limitLater))
      groups.push([`${target.name} · Claude Code · ${short(account)}`, at, list, read.reduce((sum, row) => sum + row.bytes, 0)])
    }
    // Of the global rules, those of the Codex homes this folder's sessions were recorded in, when it has any.
    const homes = rows.filter((row) => row.script === 'codex' && row.kind === 'session').map((row) => row.file.slice(0, row.file.lastIndexOf('/sessions/') + 1))
    const codex = rules.filter((row) => row.script === 'codex' && (row.kind !== 'global-rule' || !homes.length || homes.some((home) => row.file.startsWith(home))))
    if (codex.length) { const folderBytes = codex.filter((row) => row.kind === 'folder-rule').reduce((sum, row) => sum + row.bytes, 0)
      groups.push([`${target.name} · Codex`, at, codex.map((row) => part(t.kind[row.kind], short(row.file), amount(row), row.kind === 'folder-rule' ? t.limitCodex : t.limitNone, row.kind === 'folder-rule' ? (folderBytes > LIMIT.codex ? [t.cut, 'near'] : [t.fits, 'fine']) : null)), codex.reduce((sum, row) => sum + row.bytes, 0)]) }
  }
  const sources = sourceHomes([...entry.on.values()].flatMap(one => one.rows))
  return (sources.length ? `<div class="sources"><strong>${t.profiles}</strong>${sources.map(path => `<code>${esc(path)}</code>`).join('')}</div>` : '') + groups.map(([title, at, list, total]) => `<div class="box load"><div class="lhead">${esc(title)}<span class="grow"></span><span>${at ? ago(at) : ''}</span></div><ul>${list.join('')}<li class="sum"><div class="what"><b>${t.total}</b></div><div class="size">${size(total)}</div><div class="cap2"></div></li></ul></div>`).join('')
}

/* ── Pipelines: pick a machine; one finder script per kind of agent, its text in view ── */
function pipes() {
  const target = targets().find(one => one.key === state.target)
  if (!target) return `<button type="button" data-do="home">${t.back}</button><p role="alert">${t.targetGone}</p>`
  const readings = data.readings[target.key] ?? {}
  const waiting = data.scripts.filter((script) => !enabled(script))
  const item = (one) => `<button type="button" role="menuitem" data-target="${esc(one.key)}">${icon('monitor')}${esc(one.name)}${one.online ? '' : `<small>${t.offline}</small>`}${one.key === target.key ? `<small>${icon('check')}</small>` : ''}</button>`
  const all = targets()
  const menu = !state.menu ? '' : `<div class="menu" role="menu"><h6>${t.devices}</h6>${all.filter((one) => !one.ssh).map(item).join('')}<h6>${t.sshNames}</h6>${all.filter((one) => one.ssh).map(item).join('')}
    <form data-form="name"><input name="name" placeholder="${t.addName}" aria-label="${t.nameAsk}" autocomplete="off" spellcheck="false"><button type="submit">${t.add}</button></form></div>`
  const kinds = (rows) => Object.entries(rows.reduce((count, row) => ({ ...count, [row.kind]: (count[row.kind] ?? 0) + 1 }), {})).map(([kind, count]) => `${t.kind[kind] ?? esc(kind)} ${count}`).join(' · ')
  const table = (rows) => { const shown = rows.filter((row) => !row.kind.includes('session') && row.kind !== 'folder'), rest = rows.filter((row) => row.kind.includes('session')).length
    return `<ul class="found">${shown.map((row) => `<li><span class="k">${t.kind[row.kind] ?? esc(row.kind)}</span><span class="p">${esc(short(row.file))}</span><span class="n">${row.kind === 'memory-folder' ? `${t.filesCount(row.lines)} · ${size(row.bytes)}` : [size(row.bytes), row.lines === null ? '' : t.linesOf(row.lines), row.chars === '?' ? t.charsUnknown : row.chars === null ? '' : t.charsOf(row.chars)].filter(Boolean).join(' · ')}</span><span class="d">${esc(row.day)}</span></li>`).join('')}${rest ? `<li class="rest">${t.restSessions(rest)}</li>` : ''}</ul>` }
  const narrow = matchMedia('(max-width: 720px)').matches
  const card = (script) => {
    const reading = readings[script.id], busy = state.busy.has(`${target.key}/${script.id}`), fresh = !runnable(script), shownText = fresh || enabled(script) ? script.script : scriptEnabled(script)
    const by = script.by !== undefined ? t.writtenBy(who(script.by), script.at ? ago(script.at) : '') : t.bundled
    const meta = busy ? `<span class="busy"><span class="spin"></span>${t.runningNow}</span>` : fresh ? `<span class="muted">${esc(by)} · ${t.neverRan}</span>`
      : reading?.foundAt ? `<b>${t.found(reading.rows.length, reading.ms === undefined ? '' : `${(reading.ms / 1000).toFixed(2)} s`)}</b><span class="muted">${reading.rows.length ? ` · ${kinds(reading.rows)}` : ''} · ${ago(reading.foundAt)}</span>` : `<span class="muted">${esc(by)} · ${t.neverRan}</span>`
    const acts = fresh ? `${script.by !== undefined ? `<button type="button" data-drop="${esc(script.id)}">${t.drop}</button>` : ''}<button type="button" class="primary" data-enable="${esc(script.id)}">${t.enable}</button>`
      : `<button type="button" data-run="${esc(script.id)}" ${busy || !target.online ? 'disabled' : ''}>${t.rerun}</button>`
    return `<li class="pipe"><div class="top"><div><div class="t">${esc(script.name)}${fresh ? `<span class="tag wait">${t.waiting}</span>` : ''}</div><div class="d">${meta}</div></div><div class="a">${acts}</div></div>
      ${reading?.problem ? `<div class="note bad" role="alert"><span>${reading.unreachable ? `<strong>${esc(t.unreachable(target.name))}</strong>` : ''}${esc(gitInstallHint(reading.problem, t, t.rerun) || reading.problem)}${reading.foundAt ? `<br>${t.lastTime(ago(reading.foundAt))}` : ''}</span></div>` : ''}
      <details class="src"${narrow ? '' : ' open'}><summary>${t.script} <small>${t.scriptLines(shownText.trim().split('\n').length)}</small></summary><pre class="code">${esc(shownText)}</pre></details>
      ${!fresh && !enabled(script) ? `<div class="note wait"><span><strong>${t.changed}</strong>${esc(t.changedNote(by))}</span><button type="button" data-enable="${esc(script.id)}">${t.seeChange}</button></div><details class="src"><summary>${t.script} <small>${t.scriptLines(script.script.trim().split('\n').length)}</small></summary><pre class="code">${esc(script.script)}</pre></details>` : ''}
      ${reading?.rows.length ? `<details${narrow ? '' : ' open'}><summary>${t.foundFiles} <small>${t.countOf(reading.rows.length)}</small></summary>${table(reading.rows)}</details>` : ''}</li>` }
  return `<nav class="crumb"><button type="button" class="link" data-do="home">${t.back}</button><span>/</span><span>${t.pipelines}</span></nav>
    <header class="bar" style="margin-top:0"><button type="button" id="picker" aria-haspopup="menu" aria-expanded="${state.menu}">${icon('monitor')} ${named(target)}${target.online ? '' : ` <span class="muted">${t.offline}</span>`} ${icon('chevron-down')}</button>${menu}
      <span class="sub">${t.target}</span><span class="grow"></span>${waiting.length ? `<button type="button" class="primary" data-do="enable-all">${t.enableAll(waiting.length)}</button>` : ''}
      <button type="button" data-do="new"><span class="long">${t.newScript}</span><span class="short">${t.newScriptShort}</span></button></header>
    ${waiting.length ? `<div class="note wait"><span>${t.whyEnable}</span></div>` : ''}
    <div class="box"><ul class="pipes">${data.scripts.map(card).join('')}</ul></div>
    <details class="fold"><summary>${t.statsTitle} <small>${t.statsNote}</small></summary><pre class="code">${esc(data.stats)}</pre></details>
    <p class="muted" style="margin-top:12px;font-size:var(--em-font-caption)">${t.pipeNote}</p>`
}

function draw() {
  root.innerHTML = `${state.error ? `<div class="note bad" role="alert"><span>${esc(state.error)}</span></div>` : ''}${{ home, folder, pipes, computers }[state.view]()}`
}

/* ── What the person does ── */
// Words for an agent go through the host's own sheet: one of the person's agents, or a new one. A new one joins no
// chat: what it reads is on the computer, not in a group's folder. The words give it the item (itemOf): whatever machine
// the agent is on, findings_save keeps what it found on the folder's machine, and the page reads every machine's (load).
// `checker`: the agent recorded as having checked the folder (a finding's `by`), ticked in the sheet (API 85); none, none ticked.
const hand = (words, checker) => g.dispatch(words, { offer: ['my-agent', 'new-agent'], spawn: { chat: 'not_in_any_chat' }, ...(checker ? { preselect: checker } : {}) })
async function chooseFolder(reset) {
  const entry = folders().find(one => one.key === state.folder)
  if (!entry) throw new Error(t.targetGone)
  const foldersNext = { ...data.scope.folders }
  if (reset) delete foldersNext[entry.key]
  else foldersNext[entry.key] = !inFocus(entry, foldersNext)
  await setScope({ folders: foldersNext })
}

const act = {
  computers: () => { state.view = 'computers' },
  focus: () => { state.history = false; state.all = false },
  history: () => { state.history = true; state.all = false },
  toggle: () => chooseFolder(false), reset: () => chooseFolder(true),
  home: () => { state.view = 'home' }, pipes: () => { state.view = 'pipes' }, all: () => { state.all = true },
  check: async () => {
    if (data.scripts.some(runnable)) return checkAgain()
    state.view = 'pipes'
    const online = selected().filter(target => target.online)
    if (!online.length) throw new Error(t.targetGone)
    state.target = online[0].key
    draw()
    const bundled = data.scripts.filter(script => script.by === undefined)
    if (bundled.length) await enable(bundled, online)
  },
  'enable-all': () => void enable(data.scripts.filter((script) => !enabled(script))),
  new: () => hand(t.newWords),
  ask: () => { const entry = folders().find((one) => one.key === state.folder); return hand(t.checkWords(entry.folder, itemOf(entry))) },
}
root.addEventListener('click', async (event) => {
  const hit = (name) => event.target.closest(`[data-${name}]`)?.dataset[name]
  state.error = ''
  try {
    if (event.target.closest('#picker')) state.menu = !state.menu
    else if (event.target.closest('.menu form')) return
    else if (hit('target')) Object.assign(state, { target: hit('target'), menu: false })
    else if (hit('folder')) Object.assign(state, { view: 'folder', folder: hit('folder') })
    else if (hit('enable')) return void await enable([data.scripts.find((script) => script.id === hit('enable'))])
    else if (hit('retry')) { const at = hit('retry').indexOf('/'), key = hit('retry').slice(0, at), id = hit('retry').slice(at + 1), script = data.scripts.find((one) => one.id === id); return void await run(targetOf(key), { ...script, script: scriptEnabled(script) }) }
    else if (hit('run')) { const script = data.scripts.find((one) => one.id === hit('run')); return void await run(targetOf(state.target), { ...script, script: scriptEnabled(script) }) }
    else if (hit('drop')) { data.scripts = data.scripts.filter((script) => script.id !== hit('drop')); await writeJson(`scripts/${hit('drop')}.json`, null); await loadScripts() }
    else if (event.target.closest('[data-decide]')) {
      const entry = folders().find((one) => one.key === state.folder), key = `${fkey(entry)}/${hit('item')}`, decision = event.target.closest('[data-decide]').dataset.decide
      const finding = data.findings[fkey(entry)], item = finding.items.find((one) => one.id === hit('item'))
      if (decision === 'asked' && (await hand(t.fixWords(entry.folder, itemOf(entry), item.title, item.fix), finding.by)).cancelled) return
      if (decision) data.decisions[key] = decision; else delete data.decisions[key]
      await writeJson('decisions.json', data.decisions)
    } else if (hit('do')) await act[hit('do')]()
    else if (state.menu) state.menu = false
    else return
  } catch (error) { state.error = t.error(error.message) }
  draw()
})
root.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (event.target.dataset.form === 'computers') {
    const keys = new FormData(event.target).getAll('target')
    if (!keys.length) { state.error = t.pickOne; draw(); return }
    try {
      await setScope({ targets: keys })
      Object.assign(state, { error: '', view: 'home', target: keys[0], menu: false })
    } catch (error) { state.error = t.error(error.message) }
    return draw()
  }
  const name = new FormData(event.target).get('name').trim()
  if (!name) return
  if (!data.names.includes(name)) { data.names.push(name); await writeJson('ssh-names.json', data.names) }
  Object.assign(state, { target: `ssh-${slug(name)}`, menu: false })
  draw()
})
// An agent saved a script or what it found: show it.
g.onProgramNotification?.(async () => { await load(); draw() })
g.onContextChanged?.((next) => { ctx = next; t = wordsFor(langOf(ctx.locale)); document.title = t.app; draw() })

await load()
draw()

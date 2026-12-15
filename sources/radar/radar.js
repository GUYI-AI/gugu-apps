/**
 * 雷达 —— 页签:谁在关注谁,画成一张图。
 *
 * 一条线是一条提醒走的路:从被关注的 agent(事情出在它身上)指向收提醒的那一个;线上只写这条路已经送到过几次。
 * 谁订的、订到什么程度,悬停或点开时用一整句话说。在任务里打开是以这个任务为中心的局部图(1–3 层),否则是整张图。
 * 数据只来自雷达自己的订阅文件(subs/<id>.json)、后台页的账(state.json)和 listAgents —— 不读任何会话内容。
 */
import { LEVELS } from './levels.js'
import { WORDS, wordsFor } from './words.js'

const g = window.gugu
// The background page keeps the watches and listAgents says how each agent is; a phone has neither (its `gugu` has no
// onBackgroundMessage — the host's way of saying so). There the page says it is a computer's, and asks for nothing.
const desktop = typeof g.onBackgroundMessage === 'function'
const $ = (id) => document.getElementById(id)

let W = WORDS.zh
const agoOf = (iso) => (iso ? W.ago(Math.max(0, (Date.now() - Date.parse(iso)) / 1000)) : null)
/** A failed delivery's reason, for a person: by gugu's code; one kept without a code, as it was kept. */
const whyNot = (error, code) => (code === 'denied' ? W.noPermission : code === 'not-found' ? W.notHere : error)

let ctx = null
let mode = 'local'
let depth = 1
let state = null
let subs = {}
let agents = new Map() // agentId -> listAgents row
let lastPulseAt = null
let selected = null // { kind: 'node' | 'edge', id }

/** A DOM element; text is always text, never markup. */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue
    if (k === 'onclick') el.addEventListener('click', v)
    else el.setAttribute(k, v === true ? '' : String(v))
  }
  for (const child of children.flat()) if (child !== null && child !== undefined) el.append(child)
  return el
}

const graph = window.RadarGraph.create($('graph'), {
  onNodeClick: (n) => { selected = { kind: 'node', id: n.id }; renderSide() },
  onEdgeClick: (e) => { selected = { kind: 'edge', id: e.id }; renderSide() },
  onHover: (n, ev) => showTip(n ? [nodeSentence(n.id)] : null, ev),
  onEdgeHover: (e, ev) => showTip(e ? pathSentences(e) : null, ev),
})
// the frame readings, for the performance check from outside (CDP)
window.radarFrames = () => graph.stats()

let saved = new Map() // agentId -> its title when it was watched (an archived one is no longer listed)
const titleOf = (agentId) => agents.get(agentId)?.title ?? saved.get(agentId) ?? agentId
const centerId = () => (mode === 'local' ? ctx?.workspace?.agentId ?? null : null)

async function readSubscriptions() {
  const next = {}
  for (const { path, kind } of await g.listData('subs')) {
    if (kind !== 'file' || !path.endsWith('.json')) continue
    const raw = await g.readData(path)
    if (raw === null) continue
    const sub = JSON.parse(raw)
    // A file without a level 雷达 knows is not a relation: the background page says so and ends it. Never draw it.
    if (Object.hasOwn(LEVELS, sub.level)) next[sub.id] = sub
  }
  return next
}

async function load() {
  const [rawState, next, reading] = await Promise.all([g.readData('state.json'), readSubscriptions(), g.listAgents({ report: true })])
  if (!Array.isArray(reading?.agents)) throw new Error('Radar needs a gugu host with listAgents({ report: true }) support')
  const rows = reading.agents
  if (rawState !== null) state = JSON.parse(rawState)
  subs = next
  agents = new Map(rows.map((row) => [row.agentId, row]))
  for (const [id, old] of Object.entries(state.last ?? {})) {
    if (!agents.has(id) && old.deviceId && reading.unreached.some((m) => m.deviceId === null || m.deviceId === old.deviceId)) {
      agents.set(id, { ...old, agentId: id, status: null })
    }
  }
  saved = new Map()
  for (const sub of Object.values(subs)) for (const k of ['by', 'target', 'to']) if (sub.titles?.[k]) saved.set(sub[k], sub.titles[k])
}

/* ---------- sentences ---------- */
function nodeSentence(agentId) {
  const n = titleOf(agentId)
  const row = agents.get(agentId)
  if (!row) return W.gone(n)
  const source = row.deviceId ? ` ${W.observed(row.deviceLabel ?? row.deviceId, row.statusAt)}` : ''
  if (row.status === 'working') return W.working(n, agoOf(row.lastActionAt)) + source
  if (row.status === 'idle') return W.idle(n) + source
  if (row.status === 'needs_user') return W.waiting(n, W.waits[row.detail] ?? W.waitAny) + source
  if (row.status === 'error') {
    if (row.failure) return W.troubleWhy(n, row.failure.kind === 'start-failed' ? W.startFailed : W.engineQuit) + source
    return W.trouble(n) + source
  }
  return W.noStatus(n) + source
}

/** Every path a reminder can travel (who it is about → who is told), with the subscriptions and the count behind it. */
function allPaths() {
  const paths = new Map()
  for (const sub of Object.values(subs)) {
    const id = `p:${sub.target}>${sub.to}`
    const path = paths.get(id) ?? { id, source: sub.target, target: sub.to, subs: [] }
    path.subs.push(sub)
    paths.set(id, path)
  }
  return [...paths.values()].map((p) => {
    const kept = state?.paths?.[`${p.source}>${p.target}`] ?? { sent: 0, lastAt: null, failed: null }
    return { ...p, sent: kept.sent, lastAt: kept.lastAt, failed: kept.failed, label: kept.sent > 0 ? String(kept.sent) : '' }
  })
}

function pathSentences(path) {
  const lines = path.subs.map((sub) => {
    const when = W.levels[sub.level]
    return sub.by === sub.to
      ? W.watchSelf(titleOf(sub.to), titleOf(sub.target), when)
      : W.watchFor(titleOf(sub.by), titleOf(sub.to), titleOf(sub.target), when)
  })
  lines.push(path.sent > 0 ? W.sentTimes(path.sent, agoOf(path.lastAt)) : W.sentNever)
  if (path.failed) lines.push(W.lastFailed(whyNot(path.failed.error, path.failed.code)))
  return lines
}

function includesLine(sub) {
  const events = LEVELS[sub.level]
  return W.includes + events.map((e) => (e === 'stuck' ? W.events.stuck(sub.stuckMinutes) : W.events[e])).join(W.listSep) + W.end
}

/* ---------- the graph ---------- */
function model() {
  let edges = allPaths()
  const center = centerId()
  let ids
  if (center) {
    // within `depth` steps of this task's agent, along the paths either way — and along who set a path up, so the one
    // who asked for a reminder that goes to someone else is still one step away
    const near = new Map()
    const link = (a, b) => {
      for (const [x, y] of [[a, b], [b, a]]) { if (!near.has(x)) near.set(x, new Set()); near.get(x).add(y) }
    }
    for (const sub of Object.values(subs)) { link(sub.target, sub.to); link(sub.by, sub.target) }
    ids = new Set([center])
    let frontier = [center]
    for (let d = 0; d < depth; d++) {
      const next = []
      for (const id of frontier) for (const n of near.get(id) ?? []) if (!ids.has(n)) { ids.add(n); next.push(n) }
      frontier = next
    }
    edges = edges.filter((e) => ids.has(e.source) && ids.has(e.target))
  } else {
    ids = new Set(Object.values(subs).flatMap((s) => [s.by, s.target, s.to]))
  }
  const nodes = [...ids].map((id) => {
    const row = agents.get(id)
    return { id, label: titleOf(id), status: row ? row.status : 'gone', center: id === center }
  })
  return { nodes, edges }
}

function showTip(lines, ev) {
  const tip = $('tip')
  if (!lines) { tip.hidden = true; return }
  const r = $('stage').getBoundingClientRect()
  tip.replaceChildren(...lines.map((line) => h('p', {}, line)))
  tip.style.left = `${Math.max(0, Math.min(ev.clientX - r.left + 12, r.width - 260))}px`
  tip.style.top = `${ev.clientY - r.top + 12}px`
  tip.hidden = false
}

async function unwatch(id) {
  try {
    // The person stops it: no agent stamp on this call, so 雷达's program lets them stop any of them.
    const result = await g.callProgram('unwatch', { id })
    if (result?.isError) throw new Error(result.content?.[0]?.text ?? 'unwatch failed')
    await refresh()
  } catch (error) {
    g.reportError(W.couldNot(W.stop, error?.message ?? error))
  }
}


const GLYPH = { failed: 'x-circle', gone: 'archive', stuck: 'clock', waiting: 'bell', done: 'check-circle-2' }
const FILTERS = [['all', 'filterAll', () => true], ['trouble', 'filterTrouble', (e) => ['failed', 'gone', 'stuck'].includes(e.event)], ['waiting', 'filterWaiting', (e) => e.event === 'waiting'], ['done', 'filterDone', (e) => e.event === 'done']]
let filter = 'all'

function dayOf(iso) {
  const d = new Date(iso), t = new Date()
  const key = (x) => x.toDateString()
  if (key(d) === key(t)) return W.today
  t.setDate(t.getDate() - 1)
  return key(d) === key(t) ? W.yesterday : W.dayLabel(d)
}

function subLine(sub) {
  const when = W.levels[sub.level]
  const sentence = sub.by === sub.to
    ? W.watchSelf(titleOf(sub.to), titleOf(sub.target), when)
    : W.watchFor(titleOf(sub.by), titleOf(sub.to), titleOf(sub.target), when)
  return h('li', {}, h('p', { class: 'sentence' }, sentence), h('button', { onclick: () => void unwatch(sub.id) }, W.stop))
}

function note(e) {
  return h('div', { class: `note ev-${e.event}` },
    h('span', { class: 'glyph' }, h('gugu-icon', { name: GLYPH[e.event] ?? 'bell' })),
    h('div', {},
      h('div', { class: 'what' }, h('strong', {}, e.targetTitle), h('em', {}, W.eventDone[e.event] ?? '')),
      h('div', { class: 'to' }, W.toldWho(titleOf(e.to))),
      e.ok ? null : h('div', { class: 'bad' }, h('gugu-icon', { name: 'alert-triangle', size: 'sm' }), W.notArrived(whyNot(e.error, e.code)))),
    h('gugu-time', { datetime: e.at }))
}

function logList(entries) {
  if (entries.length === 0) return h('p', { class: 'muted', style: 'margin:8px 4px' }, W.noneYet)
  const out = []
  let day = null
  for (const e of entries) {
    const d = dayOf(e.at)
    if (d !== day) { out.push(h('div', { class: 'day' }, d)); day = d }
    out.push(note(e))
  }
  return out
}

function watchRow(sub) {
  const row = agents.get(sub.target)
  const kept = state?.paths?.[`${sub.target}>${sub.to}`]
  return h('div', { class: `watch status-${row ? row.status : 'gone'}` },
    h('span', { class: 'dot' }),
    h('span', { class: 'who' }, titleOf(sub.target), sub.by !== sub.to ? h('small', {}, `→ ${titleOf(sub.to)}`) : null),
    h('span', { class: 'level' }, W.levelShort[sub.level]),
    h('span', { class: 'sent' }, kept?.sent ? W.times(kept.sent) : '—'),
    h('button', { class: 'stop', onclick: () => void unwatch(sub.id) }, W.stop))
}

function renderSide() {
  const detail = $('detail')
  let log = [...(state?.log ?? [])].reverse()
  const on = new Set(model().nodes.map((n) => n.id))
  if (centerId()) log = log.filter((e) => on.has(e.target) || on.has(e.to))
  let watches = Object.values(subs).filter((s) => !centerId() || (on.has(s.target) && on.has(s.to)))
  detail.hidden = !selected
  if (selected?.kind === 'node') {
    const row = agents.get(selected.id)
    const related = Object.values(subs).filter((s) => s.by === selected.id || s.target === selected.id || s.to === selected.id)
    const status = row ? W.statusWord[row.status] ?? W.noStatus(titleOf(selected.id)) : W.statusWord.gone
    detail.replaceChildren(
      h('h4', { class: `status-${row ? row.status : 'gone'}` }, h('span', { class: 'dot', style: 'width:9px;height:9px;border-radius:50%;background:var(--node)' }), titleOf(selected.id)),
      h('p', { class: 'say' }, nodeSentence(selected.id)),
      h('dl', {}, h('dt', {}, W.propStatus), h('dd', {}, status), h('dt', {}, W.propWatchedBy), h('dd', {}, String(related.filter((s) => s.target === selected.id).length)), h('dt', {}, W.propWatches), h('dd', {}, String(related.filter((s) => s.to === selected.id).length))),
      h('div', { class: 'acts' }, row?.sessionId ? h('a', { id: 'open-session', class: 'button', role: 'button', href: '#' }, W.open) : null))
    if (row?.sessionId) {
      g.linkTo({ tab: 'radar', session: row.sessionId }).then(
        (link) => { const a = $('open-session'); if (a) a.href = link },
        (error) => g.reportError(W.couldNot(W.open, error?.message ?? error)),
      )
    }
    log = log.filter((e) => e.target === selected.id || e.to === selected.id || subs[e.sub]?.by === selected.id)
    watches = related
  } else if (selected?.kind === 'edge') {
    const path = allPaths().find((p) => p.id === selected.id)
    detail.replaceChildren(...(path
      ? [
          h('h5', {}, W.remind(titleOf(path.source), titleOf(path.target))),
          ...pathSentences(path).slice(path.subs.length).map((line) => h('p', {}, line)),
          h('ul', { class: 'list' }, path.subs.map((sub) => [subLine(sub), h('li', {}, h('p', { class: 'sentence muted' }, includesLine(sub)))]).flat()),
        ]
      : []))
    log = path ? log.filter((e) => e.target === path.source && e.to === path.target) : []
    watches = path?.subs ?? []
  }
  const counts = Object.fromEntries(FILTERS.map(([k, , f]) => [k, log.filter(f).length]))
  $('filters').replaceChildren(...FILTERS.map(([k, label]) => h('button', { role: 'tab', 'aria-selected': String(k === filter), onclick: () => { filter = k; renderSide() } }, W[label], h('span', {}, String(counts[k])))))
  const pick = FILTERS.find(([k]) => k === filter)[2]
  $('log').replaceChildren(...[logList(log.filter(pick))].flat())
  $('watch-n').textContent = String(watches.length)
  $('watch-list').replaceChildren(...watches.map(watchRow))
}

function renderBar() {
  const checked = $('checked')
  checked.replaceChildren()
  if (state?.checkedAt) checked.append(h('gugu-time', { datetime: state.checkedAt }))
  else checked.append(W.notYet)
  const problems = []
  if (state?.error) problems.push(W.lastLookFailed(state.error.message))
  const age = state?.checkedAt ? Date.now() - Date.parse(state.checkedAt) : Infinity
  if (age > 2 * 60_000) problems.push(state?.checkedAt ? W.late(Math.floor(age / 60_000)) : W.notRunning)
  $('pulse').classList.toggle('late', age > 2 * 60_000)
  $('alert').hidden = problems.length === 0
  $('alert').textContent = problems.join(' ')
  $('modes').hidden = !ctx?.workspace?.agentId
  $('mode-local').setAttribute('aria-selected', String(mode === 'local'))
  $('mode-all').setAttribute('aria-selected', String(mode === 'all'))
  $('depth-box').hidden = mode !== 'local' || !ctx?.workspace?.agentId
  const nodes = model().nodes
  $('counts').hidden = nodes.length === 0
  const n = (st) => nodes.filter((x) => (agents.get(x.id)?.status ?? 'gone') === st).length
  $('counts').replaceChildren(...[['error', W.legendTrouble, true], ['needs_user', W.countWaiting, true], ['working', W.legendWorking, false], ['idle', W.legendIdle, false]].map(([st, label, loud]) => {
    const c = n(st)
    return h('li', { class: `status-${st}${loud && c ? ' hot' : ''}` }, h('span', { class: 'dot' }), label, h('b', {}, String(c)))
  }))
}

function renderWords() {
  document.documentElement.lang = W === WORDS.zh ? 'zh-CN' : 'en'
  $('graph').setAttribute('aria-label', W.title)
  $('mode-local').textContent = W.thisTask
  $('mode-all').textContent = W.all
  $('depth-label').textContent = W.depth
  $('empty').textContent = W.emptyLocal
  $('empty-all-title').textContent = W.emptyAll
  $('empty-all-how').textContent = W.emptyAllHow
  $('l-path').textContent = W.pathHint
  $('recent').textContent = W.inbox
  $('watch-title').textContent = W.watching
  $('export').textContent = $('transfer').hidden ? W.exportAll : W.closeExport
  $('transfer-help').textContent = W.exportHelp
  $('refresh').setAttribute('aria-label', W.checkNow)
  $('counts').setAttribute('aria-label', W.propStatus)
  $('empty-example').textContent = W.emptyExample
}

function render() {
  renderBar()
  const m = model()
  // reminders that went out since the last picture travel down their paths (each one once)
  // (only once the log is read: a picture drawn before it must not make the whole log look new)
  const fresh = state && lastPulseAt !== null ? state.log.filter((e) => e.at > lastPulseAt) : []
  if (state) lastPulseAt = state.log.at(-1)?.at ?? ''
  graph.update({ ...m, deliveries: fresh.map((e) => ({ edgeId: `p:${e.target}>${e.to}`, ok: e.ok })) })
  const center = centerId()
  // alone in its task: a line under its own dot; nobody at all: gugu's empty note, in the middle of the graph
  $('empty').hidden = !(center && m.edges.length === 0 && m.nodes.length <= 1)
  $('empty-all').hidden = !(!center && m.nodes.length === 0); $('hint').hidden = m.edges.length === 0; $('side').hidden = m.nodes.length === 0
  renderSide()
}

function showError(message) {
  $('alert').hidden = false
  $('alert').textContent = message
}

async function refresh() {
  try {
    await load()
    render()
  } catch (error) {
    showError(W.couldNot(W.title, error?.message ?? error))
  }
}

// An explicit snapshot of all watches on this computer, independent of the graph filter.
// Leave the clipboard, subscription files and delivery history alone.
$('export').addEventListener('click', async () => {
  const button = $('export')
  const field = $('subscriptions')
  button.disabled = true
  try {
    if ($('transfer').hidden) {
      const subscriptions = Object.values(await readSubscriptions()).map(
        ({ id, by, target, to, level, stuckMinutes, createdAt, titles, devices }) =>
          ({ id, by, target, to, level, stuckMinutes, createdAt, titles, devices }),
      )
      field.value = JSON.stringify({ format: 'radar/subscriptions/1', subscriptions })
      $('transfer').hidden = false
      field.select()
    } else {
      field.value = ''
      $('transfer').hidden = true
    }
    button.setAttribute('aria-expanded', String(!$('transfer').hidden))
    button.textContent = $('transfer').hidden ? W.exportAll : W.closeExport
  } catch (error) {
    showError(W.couldNot(W.exportAll, error.message))
  } finally {
    button.disabled = false
  }
})

$('refresh').addEventListener('click', () => {
  if (desktop) g.sendToBackground({ type: 'check' }).catch((error) => g.reportError(W.couldNot(W.title, error?.message ?? error)))
})
$('mode-local').addEventListener('click', () => { mode = 'local'; selected = null; render(); graph.fit() })
$('mode-all').addEventListener('click', () => { mode = 'all'; selected = null; render(); graph.fit() })
$('depth').addEventListener('change', (ev) => { depth = Number(ev.target.value); render(); graph.fit() })
$('graph').addEventListener('click', (ev) => { if (ev.target === $('graph')) { selected = null; renderSide() } })

if (desktop) g.onBackgroundMessage((message) => {
  if (message?.type === 'state') void refresh()
})
if (desktop) g.onAgentsChanged(() => void refresh())
if (desktop) g.onContextChanged((next) => {
  const moved = next?.workspace?.agentId !== ctx?.workspace?.agentId
  ctx = next
  if (moved) { mode = ctx?.workspace?.agentId ? 'local' : 'all'; selected = null; graph.fit() }
  W = wordsFor(ctx?.locale)
  renderWords()
  render()
})

;(async () => {
  ctx = await g.getContext().catch(() => null)
  W = wordsFor(ctx ? ctx.locale : navigator.language)
  renderWords()
  if (!ctx) {
    showError(W.contextFailed)
    void g.reportError(W.contextFailed).catch(() => {}) // the alert above shows it already
    return
  }
  if (!desktop) {
    // style, not `hidden`: the page's own rules give its parts a display, and that wins over the attribute.
    for (const el of document.body.children) if (el.tagName !== 'SCRIPT') el.style.display = 'none'
    document.body.prepend(h('gugu-empty', { id: 'desktop-only' }, h('strong', {}, W.desktopOnly)))
    return
  }
  mode = ctx?.workspace?.agentId ? 'local' : 'all'
  renderBar()
  await refresh()
  setInterval(renderBar, 30_000)
})()

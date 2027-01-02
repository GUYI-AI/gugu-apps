// 团队看板's page: draws the chat's board. It writes one thing only, how often reporters are asked. Progress is what
// each reporter records through the tool.
import { STAGES, inReadingOrder, isFolded, isLost, reportersToAsk } from './lib/core.js'
import { exportPage } from './lib/export.js'
import { wordsFor } from './words.js'

const g = window.gugu
const $ = (selector) => document.querySelector(selector)

/** Text children go in as text, never as HTML. */
function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
    else node.setAttribute(key, value === true ? '' : value)
  }
  node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false))
  return node
}

let ctx = await g.getContext()
let t = wordsFor(ctx.locale)
/** The words that stand in main.html. */
function label() {
  document.documentElement.lang = t.lang
  document.title = t.app
  $('#every-name').textContent = t.every
  $('header label').title = t.everyHelp
  for (const option of $('#every').options) option.textContent = t.intervals[option.value]
  $('#export').textContent = t.export
  $('#export').title = t.exportHelp
}
label()
const note = (text) => { $('#note').textContent = text }
if (!ctx.file || !ctx.chat) {
  $('header').hidden = true
  $('#page').replaceChildren(h('gugu-empty', { icon: 'users' }, h('strong', {}, t.openInGroup), h('small', {}, t.ownBoard)))
  throw new Error('Team Board was opened outside a chat')
}
const f = await g.files.open(ctx.file)
const members = new Map()
const ui = { filter: 'all', open: new Set() }
g.chats.members({ chat: ctx.chat.id })
  .then((answer) => { for (const m of answer.members) members.set(m.id, m); draw() })
  .catch((error) => g.reportError(`Team Board could not read the chat's members: ${error.message}`))
g.sendToBackground?.({ type: 'chat', chat: ctx.chat.id })?.catch((error) => g.reportError(`Team Board could not reach its background page: ${error.message}`))

const nameOf = (id) => members.get(id)?.name ?? t.left
// The agent's own face, as gugu draws it; `label` names one who has left the chat.
const face = (id) => h('gugu-avatar', { user: id, size: 'sm', label: members.has(id) ? null : nameOf(id) })
/** Puts "@name" after whatever is in this chat's composer; the person writes on and sends. The comma keeps the name apart
 *  from what is typed next (gugu trims a draft, so a trailing space would be lost). */
const mention = (id) => (event) => {
  event.stopPropagation()
  g.dispatch(t.mention(nameOf(id)), { draft: true, to: { chat: ctx.chat.id } })
    .catch((error) => g.reportError(`Team Board could not write into the composer: ${error.message}`))
}
/** Someone who can be called: a button. One who has left the chat stays plain. */
const person = (id, ...content) => (members.has(id)
  ? h('button', { class: 'who', title: t.mentionTitle(nameOf(id)), onclick: mention(id), onkeydown: (e) => e.stopPropagation() }, ...content)
  : content)
/** Puts this item into the chat's composer as a pill that opens the board at it; the person writes on and sends. No `to`:
 *  a draft with refs goes to the chat the board's file is in, and gugu refuses both at once. */
const cite = (task) => (event) => {
  event.stopPropagation()
  g.dispatch('', { draft: true, refs: [{ file: f.entry, at: { task: task.id }, label: task.title }] })
    .catch((error) => g.reportError(`Team Board could not write into the composer: ${error.message}`))
}
const time = (iso) => (iso ? h('gugu-time', { datetime: iso }) : t.never)
const all = (map) => Object.entries(map ?? {}).map(([id, value]) => ({ id, ...value }))
/** What is old, behind a line that says how much there is. */
const fold = (key, label, count, body) => (count ? h('details', { open: ui.open.has(key), ontoggle: (e) => ui.open[e.target.open ? 'add' : 'delete'](key) }, h('summary', {}, `${label} ${count}`), body()) : null)

const FILTERS = { all: () => true, mine: (task, me) => task.from === me, wait: (task) => task.state === 'wait', doing: (task) => task.state === 'doing', back: (task) => task.back?.length, done: (task) => task.state === 'done' }

function dot(task, stage, k) {
  const at = STAGES.indexOf(task.stage)
  const kind = k === at ? `cur ${task.state}` : task.back?.includes(stage) ? 'x' : task.skipped?.includes(stage) ? 's' : k < at ? '' : 'n'
  return h('span', { class: 'step', title: t.stages[stage] }, h('i', { class: `dot ${kind}` }))
}

/** How long nothing was written, in whole hours. */
const silent = (at, now) => Math.floor((now - Date.parse(at)) / 3600_000)

function taskRow(task) {
  const open = ui.open.has(task.id)
  const now = Date.now()
  const lost = isLost(task, now)
  const toggle = () => { ui.cited = null; ui.open[open ? 'delete' : 'add'](task.id); draw() }
  return h('li', { class: lost ? 'lost' : null, 'data-task': task.id, 'aria-current': ui.cited === task.id ? 'true' : null },
    // Not a <button>: the reporter inside is one of its own.
    h('div', { class: 'item', role: 'button', tabindex: '0', 'aria-expanded': String(open), onclick: toggle, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } } },
      h('span', { class: 'title' }, person(task.reporter, face(task.reporter)), h('span', { class: 'what' }, h('span', { class: 'head' }, h('span', { class: 'name' }, task.title), h('span', { class: `tag ${task.state}` }, t.states[task.state])), h('small', {}, lost ? [h('b', {}, t.lost(silent(task.at, now))), ' · ', person(task.reporter, nameOf(task.reporter))] : [person(task.reporter, nameOf(task.reporter)), ' · ', time(task.at)])),
        h('button', { class: 'cite', title: t.cite, 'aria-label': t.cite, onclick: cite(task), onkeydown: (e) => e.stopPropagation() }, h('gugu-icon', { name: 'reply' }))),
      h('span', { class: 'steps' }, STAGES.map((stage, k) => dot(task, stage, k)),
        h('span', { class: `at ${task.state}` }, `${t.stages[task.stage]} · ${t.states[task.state]}`)),
      h('span', { class: 'now' }, task.now)),
    open ? h('div', { class: 'log' }, task.log.map((entry) => h('div', {}, h('small', {}, time(entry.at)), ' ', entry.text))) : null)
}

function tasks(now) {
  const me = ctx.operator?.kind === 'person' ? f.presence.self.userId : null
  const rows = inReadingOrder(all(f.data.tasks), now)
  const shown = rows.filter((task) => FILTERS[ui.filter](task, me))
  const current = shown.filter((task) => !isFolded(task, now))
  const head = h('div', { class: 'item headrow', 'aria-hidden': 'true' }, h('span', { class: 'title' }, t.thing),
    h('span', { class: 'steps' }, STAGES.map((s) => h('span', { class: 'step' }, t.stages[s]))), h('span', { class: 'now' }, t.now))
  return [
    h('div', { role: 'tablist', class: 'filters' }, Object.entries(FILTERS).filter(([key]) => key !== 'mine' || me).map(([key, test]) =>
      h('button', { role: 'tab', 'aria-selected': String(key === ui.filter), onclick: () => { ui.filter = key; draw() } }, t.filters[key], h('small', {}, ` ${rows.filter((task) => !isFolded(task, now) && test(task, me)).length}`)))),
    current.length ? [head, h('ul', { class: 'tasks' }, current.map(taskRow))] : h('p', { class: 'muted' }, t.nothing),
    fold('earlier', t.earlier, shown.length - current.length, () => h('ul', { class: 'tasks' }, shown.filter((task) => isFolded(task, now)).map(taskRow)))]
}

function versions() {
  const rows = Object.entries(f.data.versions ?? {}).sort(([, a], [, b]) => b.at.localeCompare(a.at))
  if (!rows.length) return h('p', { class: 'muted' }, t.noVersions)
  const box = ([name, v]) => h('div', { class: 'card' }, h('b', {}, name), h('small', {}, v.note), h('ul', { class: 'rows' }, v.rows.map((row) => h('li', { class: row.mark }, row.text))))
  return [h('div', { class: 'cards' }, rows.slice(0, 2).map(box)), fold('old', t.oldVersions, rows.slice(2).length, () => h('div', { class: 'cards' }, rows.slice(2).map(box)))]
}

function cost() {
  const every = Number(f.data.every) || 0
  const asked = reportersToAsk(f.data).length
  return every ? t.cost(asked, asked * (1440 / every)) : t.off(asked)
}

const section = (title, body, help) => h('section', {}, h('div', { class: 'heading' }, h('h2', {}, title), help), body)
/** How to read the dots, out of the way until asked for. */
const legend = () => h('details', { class: 'help', open: ui.open.has('legend'), ontoggle: (e) => ui.open[e.target.open ? 'add' : 'delete']('legend') },
  h('summary', { 'aria-label': t.legendName, title: t.legendName }, h('gugu-icon', { name: 'info' })),
  h('p', { class: 'muted legend' }, t.legend))

function draw() {
  const now = Date.now()
  $('#every').value = String(Number(f.data.every) || 0)
  $('#cost').textContent = cost()
  $('#page').replaceChildren(section(t.tasks, tasks(now), legend()), section(t.versions, versions()))
}

/** A cited item's pill was pressed: show that item, opened. */
function show({ query }) {
  const task = f.data.tasks?.[query.task]
  if (!task) return
  ui.filter = 'all'
  ui.cited = query.task
  ui.open.add(query.task)
  if (isFolded(task, Date.now())) ui.open.add('earlier')
  draw()
  document.querySelector(`li[data-task="${CSS.escape(query.task)}"]`)?.scrollIntoView({ block: 'center' })
}

$('#every').addEventListener('change', (event) => { f.data.every = Number(event.target.value) })

/** The board as a page of its own, kept in the chat's folder; saving it out or forwarding it is a click of its own. */
async function exportBoard() {
  const now = Date.now()
  const pad = (n) => String(n).padStart(2, '0')
  const d = new Date(now)
  const name = `${t.app} ${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}${pad(d.getMinutes())}.html`
  const html = exportPage(f.data, { t, nameOf, chat: ctx.chat.name, now })
  const [entry] = await g.files.upload({ chat: ctx.chat.id }, new File([html], name, { type: 'text/html' }))
  const act = (call) => () => g.files[call](entry).catch((error) => g.reportError(`Team Board could not ${call} the export: ${error.message}`))
  $('#exported').replaceChildren(h('span', {}, t.exported(entry.name)),
    h('button', { onclick: act('download') }, t.saveAs), h('button', { onclick: act('forward') }, t.forward))
}
$('#export').addEventListener('click', (event) => {
  const button = event.currentTarget
  button.disabled = true
  exportBoard()
    .catch((error) => g.reportError(`Team Board could not export the board: ${error.message}`))
    .finally(() => { button.disabled = false })
})
f.onChange(draw)
f.onStatus((status) => note({ offline: t.offline, gone: t.gone }[status] ?? ''))
g.onContextChanged?.((next) => { ctx = next; t = wordsFor(ctx.locale); label(); draw() })
// What counts as old depends on the clock.
setInterval(draw, 60_000)
try { draw() } catch (error) { g.reportError(`Team Board could not draw the board: ${error.message}`); throw error }
g.onLink(show)

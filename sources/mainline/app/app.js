// 主线's page: reads the chat's board and draws it. It writes two things only — how often agents are asked (a
// select) and who was just reminded. Everything about a task is written by agents through the tool.
import { DEFAULT_EVERY, isStale, lineOf, taskDone, updatedAt } from './lib/core.js'
import { WORDS, wordsFor } from './lib/words.js'

const g = window.gugu
const $ = (selector) => document.querySelector(selector)

/** h('div', { class: 'x', onclick }, child, …): text children go in as text, never as HTML. */
function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value === null || value === undefined) continue
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
    else node.setAttribute(key, value === true ? '' : value)
  }
  node.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false))
  return node
}

const ctx = await g.getContext()
const t = wordsFor(ctx.locale)
document.documentElement.lang = t === WORDS.zh ? 'zh-CN' : 'en'
document.title = t.app
$('#tabs [data-page=line]').textContent = t.line
$('#tabs [data-page=agents]').textContent = t.agents
$('#every').setAttribute('aria-label', t.howOften)
for (const option of $('#every').options) option.textContent = t.every(option.value)
const note = (text) => { $('#note').textContent = text }
if (!ctx.file || !ctx.chat) {
  $('#page').replaceChildren(h('gugu-empty', { icon: 'git-pull-request' }, h('strong', {}, t.openInChat), h('small', {}, t.openInChatHint)))
  throw new Error('Mainline was opened outside a chat')
}
const f = await g.files.open(ctx.file)
const ui = { page: 'line', task: null, reminded: new Set() }
let members = new Map()
g.chats.members({ chat: ctx.chat.id })
  .then((answer) => { members = new Map(answer.members.map((member) => [member.id, member.name])); draw() })
  .catch((error) => g.reportError(`Mainline could not read the chat's members: ${error.message}`))
// The background page reminds on time for the chats it knows; opening the board here tells it this one.
g.sendToBackground?.({ type: 'chat', chat: ctx.chat.id })?.catch((error) => g.reportError(`Mainline could not reach its background page: ${error.message}`))

const nameOf = (id, fallback) => members.get(id) ?? fallback ?? t.unknownAgent
const face = (id, fallback) => h('gugu-avatar', { user: id, name: true, size: 'xs', label: members.has(id) ? null : nameOf(id, fallback) })
const time = (iso) => h('gugu-time', { datetime: iso })
const every = () => Number(f.data.every) || DEFAULT_EVERY
const tasks = () => Object.entries(f.data.tasks ?? {}).map(([id, task]) => ({ id, ...task }))
  .sort((a, b) => Number(taskDone(a)) - Number(taskDone(b)) || String(updatedAt(b)).localeCompare(String(updatedAt(a))))

async function remind(agent, names, button) {
  button.disabled = true
  try {
    await g.dispatch(t.reminder(names), { to: { chat: ctx.chat.id, member: agent }, refs: [{ file: f.entry, label: t.app }] })
    ui.reminded.add(agent)
    draw()
  } catch (error) {
    button.disabled = false
    note(error.code === 'not-found' ? t.agentLeft : t.remindFailed(error.message))
  }
}
const mention = (agent, fallback) =>
  g.dispatch(`@[${nameOf(agent, fallback)}](aid:${agent.replace(/^user:/, '')}) `, { draft: true, to: { chat: ctx.chat.id } })
    .catch((error) => note(t.mentionFailed(error.message)))
// Icon buttons beside an agent's name: the bell asks it to update its line now, the @ puts a mention of it in the composer.
const icon = (name) => h('gugu-icon', { name })
/** The @ as lucide draws it (ISC): a plain at sign, in the same stroke as gugu's icons. */
function atIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', width: 16, height: 16, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(key, value)
  const circle = document.createElementNS(svg.namespaceURI, 'circle')
  for (const [key, value] of Object.entries({ cx: 12, cy: 12, r: 4 })) circle.setAttribute(key, value)
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute('d', 'M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8')
  svg.append(circle, path)
  return svg
}
const atButton = (agent, fallback) => h('button', { 'aria-label': `@ ${nameOf(agent, fallback)}`, title: t.mention, class: 'at', onclick: () => mention(agent, fallback) }, atIcon())
const buttons = (agent, fallback, names, primary) => { // primary: its update is long overdue, the bell takes the stale colour
  const done = ui.reminded.has(agent)
  return [
    h('button', { class: primary && !done ? 'late' : null, disabled: done, 'aria-label': done ? t.remindedName(nameOf(agent, fallback)) : t.remindName(nameOf(agent, fallback)), title: done ? t.reminded : t.remind,
      onclick: (event) => remind(agent, names, event.currentTarget) }, icon(done ? 'check' : 'bell')),
    atButton(agent, fallback),
  ]
}

const prRow = (pr, extra = []) => h('div', { class: 'pr' },
  h('div', { class: 'l1' }, h('span', {}, pr.ref.split('#')[0]), h('b', {}, `#${pr.ref.split('#')[1]}`), h('span', { class: 'st', 'data-s': pr.status }, t.status[pr.status] ?? pr.status)),
  h('div', { class: 't' }, pr.title),
  h('div', { class: 'u' }, t.updated, time(pr.at)),
  extra)

function linePage() {
  const all = tasks()
  if (!all.length) return h('gugu-empty', { icon: 'git-pull-request' }, h('strong', {}, t.noTasks), h('small', {}, t.noTasksHint))
  const task = all.find((row) => row.id === ui.task) ?? all[0]
  ui.task = task.id
  const now = Date.now()
  const counts = (row) => { const { open, merged } = lineOf(row); const left = open.flatMap((slot) => slot.prs).filter((pr) => pr.status !== 'merged').length
    return `${left ? t.unmerged(left) : merged.length ? t.allMerged : t.noPrs}${merged.length && left ? ` · ${t.merged(merged.length)}` : ''}` }
  const stale = (row) => !taskDone(row) && isStale(updatedAt(row), every(), now)
  const { open, merged } = lineOf(task)
  const doing = Object.entries(task.who ?? {}).sort(([, a], [, b]) => String(b.at).localeCompare(String(a.at)))
  const agentStale = (who) => !taskDone(task) && isStale(who.at, every(), now)
  return h('div', { class: 'layout' },
    h('nav', { class: 'tasks', 'aria-label': t.tasks }, all.map((row) => h('button', { 'aria-current': String(row.id === task.id), onclick: () => { ui.task = row.id; draw() } },
      row.name, h('small', {}, counts(row), stale(row) ? [' · ', h('span', { class: 'old' }, time(updatedAt(row)))] : null)))),
    h('div', { class: 'detail' },
      h('select', { id: 'task', 'aria-label': t.pickTask, onchange: (event) => { ui.task = event.target.value; draw() } },
        all.map((row) => h('option', { value: row.id, selected: row.id === task.id }, `${row.name}　${counts(row)}`))),
      h('h1', {}, task.name),
      h('dl', { class: 'meta' },
        h('dt', {}, t.who), h('dd', {}, doing.map(([id, who]) => h('div', { class: 'who' }, face(id, who.name), h('span', { class: 'btns' }, buttons(id, who.name, [task.name], agentStale(who)))))),
        h('dt', {}, t.lead), h('dd', {}, task.lead ? h('div', { class: 'who' }, face(task.lead.id), h('span', { class: 'btns' }, atButton(task.lead.id))) : h('span', { class: 'muted' }, t.noLead)),
        h('dt', {}, t.lastUpdate), h('dd', { class: stale(task) ? 'old' : null }, time(updatedAt(task))),
        task.say?.text ? [h('dt', {}, t.report), h('dd', {}, task.say.text)] : null),
      task.stop ? h('div', { class: 'stop', role: 'alert' },
        h('b', {}, t.stopped(nameOf(task.stop.by, task.stop.name), task.stop.pr)),
        h('small', {}, t.stoppedWhy(task.stop.ahead), time(task.stop.at))) : null,
      open.length
        ? h('ol', { class: 'line' }, open.map((slot) => {
          const moved = slot.moved ? h('div', { class: 'note' }, t.moved(slot.moved.from, slot.moved.to, slot.moved.why)) : null
          const blocked = (pr) => (task.stop?.pr === pr.ref ? h('div', { class: 'note bad' }, t.blocked) : null)
          return h('li', {}, slot.prs.length > 1
            ? h('div', { class: 'cell' }, h('div', { class: 'note' }, t.together), slot.prs.map((pr) => prRow(pr, blocked(pr))), moved)
            : prRow(slot.prs[0], [blocked(slot.prs[0]), moved]))
        }))
        : h('gugu-empty', { icon: 'git-pull-request' }, h('strong', {}, merged.length ? t.lineAllMerged : t.lineEmpty)),
      merged.length ? h('details', { class: 'done' }, h('summary', {}, t.mergedList(merged.length)), merged.map((pr) => prRow(pr))) : null))
}

function agentsPage() {
  const now = Date.now()
  // Each agent with the tasks it is on; a lead is whoever a task names, and leads come first with their agents under them.
  const agents = new Map()
  const leadOf = new Map()
  for (const task of tasks()) {
    for (const [id, who] of Object.entries(task.who ?? {})) {
      const row = agents.get(id) ?? { name: who.name, tasks: [], at: null, done: true }
      row.tasks.push(task.name)
      if (!row.at || who.at > row.at) row.at = who.at
      if (!taskDone(task)) row.done = false
      agents.set(id, row)
      if (task.lead && task.lead.id !== id) leadOf.set(id, task.lead.id)
    }
  }
  if (!agents.size) return h('gugu-empty', { icon: 'users' }, h('strong', {}, t.noAgents))
  const leads = [...new Set([...leadOf.values()])]
  const row = (id, cls, under) => {
    const agent = agents.get(id)
    const old = agent && !agent.done && isStale(agent.at, every(), now)
    return h('div', { class: `arow ${cls}` }, face(id, agent?.name),
      h('div', { class: 'acts2' }, agent ? buttons(id, agent.name, agent.tasks, old) : atButton(id)),
      h('div', { class: 'sub' }, agent ? [t.list(agent.tasks), ' · ', h('span', { class: old ? 'old' : null }, time(agent.at))] : t.under(under)))
  }
  const sections = leads.map((lead) => {
    const under = [...agents.keys()].filter((id) => leadOf.get(id) === lead)
    return h('section', { class: 'lead' }, row(lead, 'head', under.length), under.map((id) => row(id, 'kid')))
  })
  const loose = [...agents.keys()].filter((id) => !leadOf.has(id) && !leads.includes(id))
  if (loose.length) sections.push(h('section', { class: 'lead' }, h('div', { class: 'arow head' }, t.withoutLead), loose.map((id) => row(id, 'kid'))))
  return sections
}

function draw() {
  for (const tab of document.querySelectorAll('#tabs [role=tab]')) tab.setAttribute('aria-selected', String(tab.dataset.page === ui.page))
  $('#every').value = String(every())
  const page = ui.page === 'line' ? linePage() : agentsPage()
  $('#page').replaceChildren(...[page].flat())
}

$('#tabs').addEventListener('click', (event) => {
  const tab = event.target.closest('[role=tab]')
  if (tab) { ui.page = tab.dataset.page; draw() }
})
$('#every').addEventListener('change', (event) => { f.data.every = Number(event.target.value) })
f.onChange(draw)
f.onStatus((status) => note({ online: '', offline: t.offline, gone: t.gone }[status] ?? ''))
// "Long without an update" depends on the clock: look again every minute.
setInterval(draw, 60_000)
try { draw() } catch (error) { g.reportError(`Mainline could not draw the board: ${error.message}`); throw error }

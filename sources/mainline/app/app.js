// 主线's page: reads the chat's board and draws it. It writes two things only — how often agents are asked (a
// select) and who was just reminded. Everything about a task is written by agents through the tool.
import { DEFAULT_EVERY, isStale, lineOf, reminderText, taskDone, updatedAt } from './lib/core.js'

const g = window.gugu
const $ = (selector) => document.querySelector(selector)
const STATUS = { draft: '草稿', open: '开着', merged: '已合' }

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
const note = (text) => { $('#note').textContent = text }
if (!ctx.file || !ctx.chat) {
  $('#page').replaceChildren(h('gugu-empty', { icon: 'git-pull-request' }, h('strong', {}, '在一个群里打开主线'), h('small', {}, '每个群有自己的一块板')))
  throw new Error('主线 was opened outside a chat')
}
const f = await g.files.open(ctx.file)
const ui = { page: 'line', task: null, reminded: new Set() }
let members = new Map()
g.chats.members({ chat: ctx.chat.id })
  .then((answer) => { members = new Map(answer.members.map((member) => [member.id, member.name])); draw() })
  .catch((error) => g.reportError(`主线 could not read the chat's members: ${error.message}`))
// The background page reminds on time for the chats it knows; opening the board here tells it this one.
g.sendToBackground?.({ type: 'chat', chat: ctx.chat.id })?.catch((error) => g.reportError(`主线 could not reach its background page: ${error.message}`))

const nameOf = (id, fallback) => members.get(id) ?? fallback ?? '不在这个群里的智能体'
const face = (id, fallback) => h('gugu-avatar', { user: id, name: true, size: 'xs', label: members.has(id) ? null : nameOf(id, fallback) })
const time = (iso) => h('gugu-time', { datetime: iso })
const every = () => Number(f.data.every) || DEFAULT_EVERY
const tasks = () => Object.entries(f.data.tasks ?? {}).map(([id, task]) => ({ id, ...task }))
  .sort((a, b) => Number(taskDone(a)) - Number(taskDone(b)) || String(updatedAt(b)).localeCompare(String(updatedAt(a))))

async function remind(agent, names, button) {
  button.disabled = true
  try {
    await g.dispatch(reminderText(names), { to: { chat: ctx.chat.id, member: agent }, refs: [{ file: f.entry, label: '主线' }] })
    ui.reminded.add(agent)
    draw()
  } catch (error) {
    button.disabled = false
    note(error.code === 'not-found' ? '它已经不在这个群里了。' : `没提醒到：${error.message}`)
  }
}
const mention = (agent, fallback) =>
  g.dispatch(`@[${nameOf(agent, fallback)}](aid:${agent.replace(/^user:/, '')}) `, { draft: true, to: { chat: ctx.chat.id } })
    .catch((error) => note(`没放进输入框：${error.message}`))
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
const atButton = (agent, fallback) => h('button', { 'aria-label': `@ ${nameOf(agent, fallback)}`, title: '在输入框里 @ 它', class: 'at', onclick: () => mention(agent, fallback) }, atIcon())
const buttons = (agent, fallback, names, primary) => { // primary: its update is long overdue, the bell takes the stale colour
  const done = ui.reminded.has(agent)
  return [
    h('button', { class: primary && !done ? 'late' : null, disabled: done, 'aria-label': done ? `已提醒 ${nameOf(agent, fallback)}` : `提醒 ${nameOf(agent, fallback)} 更新`, title: done ? '已提醒' : '提醒它更新这条线',
      onclick: (event) => remind(agent, names, event.currentTarget) }, icon(done ? 'check' : 'bell')),
    atButton(agent, fallback),
  ]
}

const prRow = (pr, extra = []) => h('div', { class: 'pr' },
  h('div', { class: 'l1' }, h('span', {}, pr.ref.split('#')[0]), h('b', {}, `#${pr.ref.split('#')[1]}`), h('span', { class: 'st', 'data-s': pr.status }, STATUS[pr.status] ?? pr.status)),
  h('div', { class: 't' }, pr.title),
  h('div', { class: 'u' }, '更新 ', time(pr.at)),
  extra)

function linePage() {
  const all = tasks()
  if (!all.length) return h('gugu-empty', { icon: 'git-pull-request' }, h('strong', {}, '还没有任务'), h('small', {}, '智能体把第一个 PR 放进线里，这里就有了'))
  const task = all.find((t) => t.id === ui.task) ?? all[0]
  ui.task = task.id
  const now = Date.now()
  const counts = (t) => { const { open, merged } = lineOf(t); const left = open.flatMap((slot) => slot.prs).filter((pr) => pr.status !== 'merged').length
    return `${left ? `${left} 个没合` : merged.length ? '都合了' : '还没有 PR'}${merged.length && left ? ` · 已合 ${merged.length}` : ''}` }
  const stale = (t) => !taskDone(t) && isStale(updatedAt(t), every(), now)
  const { open, merged } = lineOf(task)
  const doing = Object.entries(task.who ?? {}).sort(([, a], [, b]) => String(b.at).localeCompare(String(a.at)))
  const agentStale = (who) => !taskDone(task) && isStale(who.at, every(), now)
  return h('div', { class: 'layout' },
    h('nav', { class: 'tasks', 'aria-label': '任务' }, all.map((t) => h('button', { 'aria-current': String(t.id === task.id), onclick: () => { ui.task = t.id; draw() } },
      t.name, h('small', {}, counts(t), stale(t) ? [' · ', h('span', { class: 'old' }, time(updatedAt(t)))] : null)))),
    h('div', { class: 'detail' },
      h('select', { id: 'task', 'aria-label': '选一个任务', onchange: (event) => { ui.task = event.target.value; draw() } },
        all.map((t) => h('option', { value: t.id, selected: t.id === task.id }, `${t.name}　${counts(t)}`))),
      h('h1', {}, task.name),
      h('dl', { class: 'meta' },
        h('dt', {}, '谁在干'), h('dd', {}, doing.map(([id, who]) => h('div', { class: 'who' }, face(id, who.name), h('span', { class: 'btns' }, buttons(id, who.name, [task.name], agentStale(who)))))),
        h('dt', {}, '总管'), h('dd', {}, task.lead ? h('div', { class: 'who' }, face(task.lead.id), h('span', { class: 'btns' }, atButton(task.lead.id))) : h('span', { class: 'muted' }, '还没人写')),
        h('dt', {}, '最近更新'), h('dd', { class: stale(task) ? 'old' : null }, time(updatedAt(task))),
        task.say?.text ? [h('dt', {}, '报告'), h('dd', {}, task.say.text)] : null),
      task.stop ? h('div', { class: 'stop', role: 'alert' },
        h('b', {}, `${nameOf(task.stop.by, task.stop.name)} 想把 ${task.stop.pr} 改成「已合」，没改成。`),
        h('small', {}, `它前面还有 ${task.stop.ahead.length} 个没合：${task.stop.ahead.join('、')}。要先调位置，才能改。 · `, time(task.stop.at))) : null,
      open.length
        ? h('ol', { class: 'line' }, open.map((slot) => {
          const moved = slot.moved ? h('div', { class: 'note' }, `从第 ${slot.moved.from} 格调到第 ${slot.moved.to} 格：${slot.moved.why}`) : null
          const blocked = (pr) => (task.stop?.pr === pr.ref ? h('div', { class: 'note bad' }, '想改成「已合」，被挡住了') : null)
          return h('li', {}, slot.prs.length > 1
            ? h('div', { class: 'cell' }, h('div', { class: 'note' }, '这一格要一起合'), slot.prs.map((pr) => prRow(pr, blocked(pr))), moved)
            : prRow(slot.prs[0], [blocked(slot.prs[0]), moved]))
        }))
        : h('gugu-empty', { icon: 'git-pull-request' }, h('strong', {}, merged.length ? '这条线上的都合了' : '这条线上还没有 PR')),
      merged.length ? h('details', { class: 'done' }, h('summary', {}, `已合 ${merged.length} 个`), merged.map((pr) => prRow(pr))) : null))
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
  if (!agents.size) return h('gugu-empty', { icon: 'users' }, h('strong', {}, '还没有智能体用过主线'))
  const leads = [...new Set([...leadOf.values()])]
  const row = (id, cls, under) => {
    const agent = agents.get(id)
    const old = agent && !agent.done && isStale(agent.at, every(), now)
    return h('div', { class: `arow ${cls}` }, face(id, agent?.name),
      h('div', { class: 'acts2' }, agent ? buttons(id, agent.name, agent.tasks, old) : atButton(id)),
      h('div', { class: 'sub' }, agent ? [agent.tasks.join('、'), ' · ', h('span', { class: old ? 'old' : null }, time(agent.at))] : `下面 ${under} 个`))
  }
  const sections = leads.map((lead) => {
    const under = [...agents.keys()].filter((id) => leadOf.get(id) === lead)
    return h('section', { class: 'lead' }, row(lead, 'head', under.length), under.map((id) => row(id, 'kid')))
  })
  const loose = [...agents.keys()].filter((id) => !leadOf.has(id) && !leads.includes(id))
  if (loose.length) sections.push(h('section', { class: 'lead' }, h('div', { class: 'arow head' }, '还没写总管'), loose.map((id) => row(id, 'kid'))))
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
f.onStatus((status) => note({ online: '', offline: '离线：看到的是上次连上时的样子', gone: '这块板的文件不在了' }[status] ?? ''))
// "Long without an update" depends on the clock: look again every minute.
setInterval(draw, 60_000)
try { draw() } catch (error) { g.reportError(`主线 could not draw the board: ${error.message}`); throw error }

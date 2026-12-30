// 团队看板's page: draws the chat's board. It writes one thing only, how often reporters are asked. Progress is what
// each reporter records through the tool.
import { STAGES, inReadingOrder, isFolded, isLost, reportersToAsk } from './lib/core.js'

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

const ctx = await g.getContext()
const note = (text) => { $('#note').textContent = text }
if (!ctx.file || !ctx.chat) {
  $('header').hidden = true
  $('#page').replaceChildren(h('gugu-empty', { icon: 'users' }, h('strong', {}, '在一个群里打开团队看板'), h('small', {}, '每个群有自己的一块板')))
  throw new Error('团队看板 was opened outside a chat')
}
const f = await g.files.open(ctx.file)
const members = new Map()
const ui = { filter: '全部', open: new Set() }
g.chats.members({ chat: ctx.chat.id })
  .then((answer) => { for (const m of answer.members) members.set(m.id, m); draw() })
  .catch((error) => g.reportError(`团队看板 could not read the chat's members: ${error.message}`))
g.sendToBackground?.({ type: 'chat', chat: ctx.chat.id })?.catch((error) => g.reportError(`团队看板 could not reach its background page: ${error.message}`))

const nameOf = (id) => members.get(id)?.name ?? '已离开的成员'
// The agent's own face, as gugu draws it; `label` names one who has left the chat.
const face = (id) => h('gugu-avatar', { user: id, size: 'sm', label: members.has(id) ? null : nameOf(id) })
const time = (iso) => (iso ? h('gugu-time', { datetime: iso }) : '还没记过')
const all = (map) => Object.entries(map ?? {}).map(([id, value]) => ({ id, ...value }))
/** What is old, behind a line that says how much there is. */
const fold = (label, count, body) => (count ? h('details', { open: ui.open.has(label), ontoggle: (e) => ui.open[e.target.open ? 'add' : 'delete'](label) }, h('summary', {}, `${label} ${count}`), body()) : null)

const FILTERS = { 全部: () => true, 我提的: (t, me) => t.from === me, 等人: (t) => t.state === 'wait', 进行中: (t) => t.state === 'doing', 被打回: (t) => t.back?.length, 做完了: (t) => t.state === 'done' }

function dot(task, stage, k) {
  const at = STAGES.indexOf(task.stage)
  const kind = k === at ? `cur ${task.state}` : task.back?.includes(stage) ? 'x' : task.skipped?.includes(stage) ? 's' : k < at ? '' : 'n'
  return h('span', { class: 'step', title: stage }, h('i', { class: `dot ${kind}` }))
}

const TASK_WORDS = { doing: '进行中', wait: '等人', done: '做完了' }

/** How long nothing was written, in whole hours, or days from two days on. */
const silent = (at, now) => { const hours = Math.floor((now - Date.parse(at)) / 3600_000); return hours < 48 ? `${hours} 小时` : `${Math.floor(hours / 24)} 天` }

function taskRow(task) {
  const open = ui.open.has(task.id)
  const now = Date.now()
  const lost = isLost(task, now)
  return h('li', { class: lost ? 'lost' : null },
    h('button', { class: 'item', 'aria-expanded': String(open), onclick: () => { ui.open[open ? 'delete' : 'add'](task.id); draw() } },
      h('span', { class: 'title' }, face(task.reporter), h('span', {}, task.title, h('span', { class: `tag ${task.state}` }, TASK_WORDS[task.state]), h('small', {}, lost ? [h('b', {}, `可能跟丢 · ${silent(task.at, now)}没记`), ' · 报告人 ', nameOf(task.reporter)] : ['报告人 ', nameOf(task.reporter), ' · ', time(task.at)]))),
      h('span', { class: 'steps' }, STAGES.map((stage, k) => dot(task, stage, k)),
        h('span', { class: `at ${task.state}` }, `${task.stage} · ${TASK_WORDS[task.state]}`)),
      h('span', { class: 'now' }, task.now)),
    open ? h('div', { class: 'log' }, task.log.map((entry) => h('div', {}, h('small', {}, time(entry.at)), ' ', entry.text))) : null)
}

function tasks(now) {
  const me = ctx.operator?.kind === 'person' ? f.presence.self.userId : null
  const rows = inReadingOrder(all(f.data.tasks), now)
  const shown = rows.filter((t) => FILTERS[ui.filter](t, me))
  const current = shown.filter((t) => !isFolded(t, now))
  const head = h('div', { class: 'item headrow', 'aria-hidden': 'true' }, h('span', { class: 'title' }, '事情'),
    h('span', { class: 'steps' }, STAGES.map((s) => h('span', { class: 'step' }, s))), h('span', { class: 'now' }, '现在'))
  return [
    h('div', { role: 'tablist', class: 'filters' }, Object.entries(FILTERS).filter(([name]) => name !== '我提的' || me).map(([name, test]) =>
      h('button', { role: 'tab', 'aria-selected': String(name === ui.filter), onclick: () => { ui.filter = name; draw() } }, name, h('small', {}, ` ${rows.filter((t) => !isFolded(t, now) && test(t, me)).length}`)))),
    current.length ? [head, h('ul', { class: 'tasks' }, current.map(taskRow))] : h('p', { class: 'muted' }, '这一类现在没有事情'),
    fold('更早做完的', shown.length - current.length, () => h('ul', { class: 'tasks' }, shown.filter((t) => isFolded(t, now)).map(taskRow))),
    h('p', { class: 'muted legend' }, '● 走过　○ 还没到　红点被打回　斜纹跳过　大圆点是现在停在哪：蓝 进行中，橙 等人，绿 做完了。点一行看经过。')]
}

function versions() {
  const rows = Object.entries(f.data.versions ?? {}).sort(([, a], [, b]) => b.at.localeCompare(a.at))
  if (!rows.length) return h('p', { class: 'muted' }, '还没有版本记录')
  const box = ([name, v]) => h('div', { class: 'card' }, h('b', {}, name), h('small', {}, v.note), h('ul', { class: 'rows' }, v.rows.map((row) => h('li', { class: row.mark }, row.text))))
  return [h('div', { class: 'cards' }, rows.slice(0, 2).map(box)), fold('旧版本', rows.slice(2).length, () => h('div', { class: 'cards' }, rows.slice(2).map(box)))]
}

function cost() {
  const every = Number(f.data.every) || 0
  const asked = reportersToAsk(f.data).length
  if (!every) return `不会自动唤醒谁；打开后现在会催 ${asked} 位报告人`
  return `催 ${asked} 位报告人 · 每天最多 ${asked * (1440 / every)} 轮对话 · 不会自己停`
}

const section = (title, body) => h('section', {}, h('h2', {}, title), body)

function draw() {
  const now = Date.now()
  $('#every').value = String(Number(f.data.every) || 0)
  $('#cost').textContent = cost()
  $('#page').replaceChildren(section('任务图', tasks(now)), section('版本图', versions()))
}

$('#every').addEventListener('change', (event) => { f.data.every = Number(event.target.value) })
f.onChange(draw)
f.onStatus((status) => note({ online: '', offline: '离线：看到的是上次连上时的样子', gone: '这块板的文件不在了' }[status] ?? ''))
// What counts as old depends on the clock.
setInterval(draw, 60_000)
try { draw() } catch (error) { g.reportError(`团队看板 could not draw the board: ${error.message}`); throw error }

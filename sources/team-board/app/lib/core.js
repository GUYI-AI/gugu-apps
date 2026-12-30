// 团队看板: what a board holds and every rule about it, shared by the page, the background page and tools.js.
//
// Board: { v, every, tasks: { id: Task }, versions: { name: Version }, asked: { reporter: { slot, by } } }
// Task:  { title, reporter, from?, made, at, stage, back: [stage], skipped: [stage], state, now, log: [{ at, text }] }
// Version: { note, rows: [{ mark, text }], at }
// Every task has one reporter, a lead: a member agent that is not another agent's sub-agent. Only leads record, only they are asked.
// Maps by id everywhere: two agents writing at once both land.

export const STAGES = ['定位', '设计', '拍板', '实现', '我验', '你验', '发布']
export const TASK_STATES = ['doing', 'wait', 'done']
export const MARKS = ['ok', 'bad', 'todo']
/** A record older than this is old. */
export const OLD_AFTER = 12 * 3600_000
export const BOARD_NAME = '看板.team-board.json'

/** The chat's leads: its agents that stand on their own, told by gugu's own list of agents and never by a name. */
export function leadsOf(members, agents) {
  const top = new Set(agents.filter((agent) => !agent.parentAgentId).map((agent) => agent.agentId))
  return members.filter((m) => m.kind === 'agent' && top.has(m.id)).map((m) => m.id)
}

export const emptyBoard = () => ({ v: 1, every: 0, tasks: {}, versions: {}, asked: {} })

export const isOld = (at, now) => !at || now - Date.parse(at) > OLD_AFTER
/** Unfinished and silent: it may have been dropped. It goes to the top, never out of sight. */
export const isLost = (task, now) => task.state !== 'done' && isOld(task.at, now)
/** Only what is finished is ever folded away. */
export const isFolded = (task, now) => task.state === 'done' && isOld(task.at, now)
/** The order they are read in: what may be lost first, longest silent on top; then the latest written. */
export const inReadingOrder = (tasks, now) => [...tasks].sort((a, b) => Number(isLost(b, now)) - Number(isLost(a, now)) || (isLost(a, now) ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at)))

const fail = (message) => { throw new Error(message) }
const line = (value, max, name) => {
  const text = String(value).trim()
  if (!text || text.length > max) fail(`${name} is one sentence of 1 to ${max} characters`)
  return text
}
const oneOf = (value, list, name) => (list.includes(value) ? value : fail(`${name} is one of ${list.join(', ')}`))
const member = (value, name) => {
  const found = String(value).match(/^(?:user:|aid:)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i)
  return found ? `user:${found[1].toLowerCase()}` : fail(`${name} is a member id: user:<uuid>`)
}

/** One record by the lead `by`: one of its tasks, a version. `leads` are the chat's leads. Returns what was written. */
export function record(board, input, { by, now, leads }) {
  if (!leads.includes(by)) fail('only a lead records on this board: an agent of this chat that is not a sub-agent. Tell the one that started you')
  const did = []
  if (input.task) {
    const t = input.task
    const title = line(t.title ?? '', 60, 'task.title')
    const reporter = t.reporter === undefined ? undefined : member(t.reporter, 'task.reporter')
    if (reporter && !leads.includes(reporter)) fail('task.reporter is a lead of this chat')
    let id = Object.keys(board.tasks).find((key) => board.tasks[key].title === title)
    if (id && board.tasks[id].reporter !== by) fail(`"${title}" has another reporter. Only its reporter records it.`)
    if (!id) {
      id = crypto.randomUUID().slice(0, 8)
      board.tasks[id] = { title, reporter: by, made: now, stage: STAGES[0], back: [], skipped: [], state: 'doing', now: '', log: [] }
    }
    const task = board.tasks[id]
    if (reporter) task.reporter = reporter
    if (t.stage !== undefined) task.stage = oneOf(t.stage, STAGES, 'task.stage')
    for (const key of ['back', 'skipped']) if (t[key] !== undefined) task[key] = t[key].map((s) => oneOf(s, STAGES, `task.${key}`))
    if (t.state !== undefined) task.state = oneOf(t.state, TASK_STATES, 'task.state')
    if (t.from !== undefined) task.from = member(t.from, 'task.from')
    if (t.now !== undefined) {
      const text = line(t.now, 200, 'task.now')
      if (text !== task.now) task.log = [...task.log, { at: now, text }].slice(-30)
      task.now = text
    }
    task.at = now
    did.push(`task "${title}"`)
  }
  if (input.version) {
    const v = input.version
    const key = line(v.name ?? '', 60, 'version.name')
    const rows = (v.rows ?? board.versions[key]?.rows ?? []).map((row) => ({ mark: oneOf(row.mark, MARKS, 'version.rows.mark'), text: line(row.text ?? '', 160, 'version.rows.text') }))
    board.versions[key] = { note: v.note === undefined ? (board.versions[key]?.note ?? '') : String(v.note).slice(0, 200), rows, at: now }
    did.push(`version "${key}"`)
  }
  return did
}

/** The board as an agent reads it: everything unfinished and what was lately finished; older finished ones are counted. */
export function boardText(board, now, { who = (id) => id } = {}) {
  const tasks = Object.values(board.tasks)
  if (!tasks.length) return 'Nothing on the board yet.'
  const shown = inReadingOrder(tasks.filter((task) => !isFolded(task, now)), now)
  const lines = shown.slice(0, 30).map((task) => `[${isLost(task, now) ? 'maybe lost · ' : ''}${task.state} · ${task.stage}] ${task.title} (reporter ${who(task.reporter)}, last ${task.at}): ${task.now}`)
  lines.push(`${tasks.length - shown.length} older finished tasks not listed${shown.length > 30 ? `, ${shown.length - 30} more not finished or lately finished` : ''}.`)
  return lines.join('\n')
}

export const slotStart = (every, now) => new Date(Math.floor(now / (every * 60_000)) * every * 60_000).toISOString()

/** A reporter's tasks it is asked about: in progress, however long silent. Waiting and done ones wake nobody. */
export const askedAbout = (board, reporter) => Object.values(board.tasks).filter((task) => task.reporter === reporter && task.state === 'doing')

export const reportersToAsk = (board) => [...new Set(Object.values(board.tasks).map((task) => task.reporter))].filter((id) => askedAbout(board, id).length)

/** Who to ask in this slot; one that recorded all of them in the slot, or was asked in it, is left alone. */
export function dueReminders(board, now) {
  const every = Number(board.every) || 0
  if (!every) return { slot: null, reminders: [] }
  const slot = slotStart(every, now)
  const reminders = reportersToAsk(board)
    .filter((id) => (board.asked[id]?.slot ?? '') < slot)
    .map((id) => ({ agent: id, tasks: askedAbout(board, id).filter((task) => task.at < slot).map((task) => task.title) }))
    .filter((reminder) => reminder.tasks.length)
  return { slot, reminders }
}

export const reminderText = (tasks) => `团队看板到点了：请用 team-board__record 记一下进度（${tasks.map((t) => `「${t}」`).join('')}）。改了什么写什么；没变化就原样再记一次 task.now。记完即可，不用回复。`

// 主线: one PR line per task. Pure functions over the board object, shared by the page, the background page and
// tools.js. Every write goes through `act`, so every word on the page was written by an agent's action.
//
// Board: { v, every, tasks: { id: Task }, asked: { agent: { slot, by } } }
// Task:  { name, at, by, who: { agent: { name, at } }, lead?: { id, at, by }, say?: { text, at, by },
//          slots: { id: { pos, prs: { ref: { title, status, at, by } }, moved?: { from, to, why, at, by } } },
//          stop?: { pr, ahead: [ref], at, by, name } }
// A slot is one place in the merge order; PRs that must merge together share a slot. Maps by id everywhere: two
// agents writing at once both land.

export const STATUSES = ['draft', 'open', 'merged']
export const DEFAULT_EVERY = 30
export const BOARD_NAME = '主线.mainline.json'

export const emptyBoard = () => ({ v: 1, every: DEFAULT_EVERY, tasks: {}, asked: {} })

const refuse = (message) => { throw Object.assign(new Error(message), { refused: true }) }
const newId = () => Math.random().toString(36).slice(2, 10)

/** `gugu#5148`, `GUYI-AI/gugu#5148` or a pull request URL → `gugu#5148` (another owner keeps its `owner/`). */
export function parsePr(input) {
  const text = String(input ?? '').trim()
  const url = text.match(/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)/)
  const short = text.match(/^(?:([\w.-]+)\/)?([\w.-]+)#(\d+)$/)
  const found = url ? [url[1], url[2], url[3]] : short ? [short[1], short[2], short[3]] : null
  if (!found) refuse(`"${text}" is not a pull request: write it as repo#number, e.g. gugu#5148`)
  const [owner, repo, number] = found
  return `${owner && owner !== 'GUYI-AI' ? `${owner}/` : ''}${repo}#${number}`
}

/** `user:<uuid>` from `user:` / `aid:` / a bare uuid. */
export function parseAgent(input) {
  const found = String(input ?? '').trim().match(/^(?:user:|aid:)?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i)
  if (!found) refuse(`"${input}" is not an agent: write it as user:<uuid> or aid:<uuid>`)
  return `user:${found[1].toLowerCase()}`
}

const slotMerged = (slot) => Object.values(slot.prs ?? {}).every((pr) => pr.status === 'merged')
const slotPrs = (slot) => Object.entries(slot.prs ?? {}).map(([ref, pr]) => ({ ref, ...pr })).sort((a, b) => String(a.at).localeCompare(String(b.at)) || a.ref.localeCompare(b.ref))

/** The line as it is drawn: slots still open, in merge order, then merged PRs, newest first. */
export function lineOf(task) {
  const slots = Object.entries(task.slots ?? {}).map(([id, slot]) => ({ id, pos: slot.pos, moved: slot.moved ?? null, prs: slotPrs(slot) })).filter((slot) => slot.prs.length)
  const open = slots.filter((slot) => slot.prs.some((pr) => pr.status !== 'merged')).sort((a, b) => a.pos - b.pos || a.id.localeCompare(b.id))
  const merged = slots.filter((slot) => slot.prs.every((pr) => pr.status === 'merged')).flatMap((slot) => slot.prs).sort((a, b) => String(b.at).localeCompare(String(a.at)))
  return { open, merged }
}

export const findTask = (board, key) => {
  const wanted = String(key ?? '').trim()
  if (board.tasks?.[wanted]) return wanted
  return Object.keys(board.tasks ?? {}).find((id) => board.tasks[id].name === wanted) ?? null
}

const findSlot = (task, ref) => Object.keys(task.slots ?? {}).find((id) => task.slots[id].prs?.[ref]) ?? null

/** When anyone last wrote to this task. */
export const updatedAt = (task) => Object.values(task.who ?? {}).map((who) => who.at).sort().at(-1) ?? task.at

/** Done: it has PRs and every one is merged. A task with no PR yet is not done. */
export const taskDone = (task) => { const slots = Object.values(task.slots ?? {}); return slots.length > 0 && slots.every(slotMerged) }

export const isStale = (at, every, now) => !at || now - Date.parse(at) > 2 * every * 60_000

/**
 * One call of the tool. `action` is put / move / set, or absent: then only who, lead and the report are written.
 * Returns { task, message, refused? }. A refusal that must be seen on the page (a merge blocked by PRs ahead of it)
 * is written to the task and returned with `refused: true`; every other refusal throws and writes nothing.
 */
export function act(board, input, { by, name, now }) {
  if (!board.tasks) Object.assign(board, emptyBoard())
  const taskName = String(input.task ?? '').trim()
  if (!taskName) refuse('task is required: the name of the piece of work this line belongs to')
  let id = findTask(board, taskName)
  let made = false
  if (!id) {
    if (input.action && input.action !== 'put') refuse(`there is no task "${taskName}". Tasks: ${Object.values(board.tasks).map((t) => t.name).join(', ') || 'none yet'}`)
    id = newId()
    board.tasks[id] = { name: taskName, at: now, by, who: {}, slots: {} }
    made = true
  }
  const task = board.tasks[id]
  if (!task.who) task.who = {}
  if (!task.slots) task.slots = {}
  task.who[by] = { name: name ?? task.who[by]?.name ?? null, at: now }
  if (input.lead !== undefined) task.lead = { id: parseAgent(input.lead), at: now, by }
  if (input.say !== undefined) {
    const text = String(input.say).trim()
    if (text.length > 120) refuse('say is one sentence: 120 characters at most')
    task.say = { text, at: now, by }
  }
  const head = made ? `Made the task "${taskName}". ` : ''
  if (!input.action) return { task: id, message: `${head}Recorded.` }

  if (input.action === 'put') {
    const ref = parsePr(input.pr)
    const status = input.status ?? 'open'
    if (!['draft', 'open'].includes(status)) refuse('a PR is put on the line as draft or open; set it to merged afterwards')
    const elsewhere = Object.values(board.tasks).find((other) => other !== task && findSlot(other, ref))
    if (elsewhere) refuse(`${ref} is already on the line of "${elsewhere.name}"`)
    const existing = findSlot(task, ref)
    if (existing) {
      Object.assign(task.slots[existing].prs[ref], { title: input.title ?? task.slots[existing].prs[ref].title, at: now, by })
      return { task: id, message: `${head}${ref} was already on the line; its record is updated.` }
    }
    if (!String(input.title ?? '').trim()) refuse('title is required when a PR is put on the line')
    const pr = { title: String(input.title).trim(), status, at: now, by }
    if (input.with !== undefined) {
      const beside = findSlot(task, parsePr(input.with))
      if (!beside) refuse(`${parsePr(input.with)} is not on this line, so ${ref} cannot share its place`)
      task.slots[beside].prs[ref] = pr
      return { task: id, message: `${head}${ref} shares the place of ${parsePr(input.with)}: they merge together.` }
    }
    const last = Math.max(0, ...Object.values(task.slots).map((slot) => slot.pos))
    task.slots[newId()] = { pos: last + 1, prs: { [ref]: pr } }
    return { task: id, message: `${head}${ref} is at the end of the line.` }
  }

  const ref = parsePr(input.pr)
  const slotId = findSlot(task, ref)
  if (!slotId) refuse(`${ref} is not on the line of "${task.name}". Put it there first`)
  const { open } = lineOf(task)
  const index = open.findIndex((slot) => slot.id === slotId)

  if (input.action === 'move') {
    const why = String(input.why ?? '').trim()
    if (!why) refuse('why is required when a PR is moved: one sentence')
    if (why.length > 120) refuse('why is one sentence: 120 characters at most')
    if (index < 0) refuse(`${ref} is merged; a merged PR is not moved`)
    const to = Number(input.to)
    if (!Number.isInteger(to) || to < 1 || to > open.length) refuse(`to is a place from 1 to ${open.length}`)
    if (to - 1 === index) refuse(`${ref} is already at place ${to}`)
    const rest = open.filter((slot) => slot.id !== slotId)
    const before = rest[to - 2]?.pos ?? (rest[0]?.pos ?? 1) - 2
    const after = rest[to - 1]?.pos ?? (rest.at(-1)?.pos ?? 0) + 2
    const slot = task.slots[slotId]
    slot.pos = (before + after) / 2
    slot.moved = { from: index + 1, to, why, at: now, by }
    for (const pr of Object.values(slot.prs)) Object.assign(pr, { at: now })
    if (task.stop?.pr === ref) delete task.stop
    return { task: id, message: `${ref} moved from place ${index + 1} to place ${to}.` }
  }

  if (input.action === 'set') {
    if (!STATUSES.includes(input.status)) refuse(`status is one of ${STATUSES.join(', ')}`)
    const pr = task.slots[slotId].prs[ref]
    if (input.status === 'merged' && pr.status !== 'merged') {
      const ahead = open.slice(0, Math.max(index, 0)).flatMap((slot) => slot.prs.filter((p) => p.status !== 'merged').map((p) => p.ref))
      if (ahead.length) {
        task.stop = { pr: ref, ahead, at: now, by, name: name ?? null }
        return { task: id, refused: true, message: `${ref} was not set to merged: ${ahead.length} PR${ahead.length > 1 ? 's' : ''} ahead of it on the line ${ahead.length > 1 ? 'are' : 'is'} not merged: ${ahead.join(', ')}. Merge them first, or move ${ref} ahead of them (action "move", with why) and set it again.` }
      }
    }
    // The same status again is how an agent says "nothing changed": the record's time moves.
    Object.assign(pr, { status: input.status, at: now, by })
    if (task.stop?.pr === ref && input.status === 'merged') delete task.stop
    return { task: id, message: `${ref} is ${input.status}.` }
  }
  refuse('action is put, move or set')
}

/** The board as an agent reads it. */
export function boardText(board, taskKey, { who = (id) => id } = {}) {
  const ids = taskKey ? [findTask(board, taskKey)].filter(Boolean) : Object.keys(board.tasks ?? {})
  if (taskKey && !ids.length) return `No task "${taskKey}". Tasks: ${Object.values(board.tasks ?? {}).map((t) => t.name).join(', ') || 'none yet'}`
  if (!ids.length) return 'No task yet. Put a PR on a line to make one.'
  return ids.map((id) => {
    const task = board.tasks[id]
    const { open, merged } = lineOf(task)
    const lines = [`# ${task.name}${taskDone(task) ? ' (all merged)' : ''}`,
      `doing: ${Object.keys(task.who ?? {}).map(who).join(', ') || 'nobody'} · lead: ${task.lead ? who(task.lead.id) : 'not said'} · last update ${updatedAt(task)}`]
    if (task.say?.text) lines.push(`report: ${task.say.text}`)
    if (task.stop) lines.push(`BLOCKED: ${task.stop.pr} could not be set to merged; ahead of it: ${task.stop.ahead.join(', ')}`)
    open.forEach((slot, i) => lines.push(`${i + 1}. ${slot.prs.map((pr) => `${pr.ref} [${pr.status}] ${pr.title}`).join('  +  ')}`))
    if (!open.length) lines.push(merged.length ? '(nothing open)' : '(no PR on this line yet)')
    if (merged.length) lines.push(`merged: ${merged.map((pr) => pr.ref).join(', ')}`)
    return lines.join('\n')
  }).join('\n\n')
}

/** The start of the polling slot `now` falls in, as ISO: every computer that polls computes the same one. */
export const slotStart = (every, now) => new Date(Math.floor(now / (every * 60_000)) * every * 60_000).toISOString()

/** Who to remind in this slot: every agent on a task that is not done, once, with its tasks' names. */
export function dueReminders(board, now) {
  const every = Number(board.every) || DEFAULT_EVERY
  const slot = slotStart(every, now)
  const byAgent = new Map()
  for (const task of Object.values(board.tasks ?? {})) {
    if (taskDone(task)) continue
    for (const [agent, who] of Object.entries(task.who ?? {})) {
      // Asked already in this slot, or it wrote to the line in this slot by itself: not again until the next one.
      if ((board.asked?.[agent]?.slot ?? '') >= slot || who.at >= slot) continue
      byAgent.set(agent, [...(byAgent.get(agent) ?? []), task.name])
    }
  }
  return { slot, reminders: [...byAgent].map(([agent, tasks]) => ({ agent, tasks })) }
}

export const reminderText = (tasks) =>
  `主线面板提醒：请用 mainline__line 更新「${tasks.join('」「')}」这条线。PR 有变化就 put / move / set；没变化就对任意一个 PR 再 set 一次原来的状态，并带上 say 写一句现在做到哪。`

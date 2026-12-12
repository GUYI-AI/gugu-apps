import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, boardText, dueReminders, emptyBoard, isStale, lineOf, parseAgent, parsePr, slotStart, taskDone, updatedAt } from '../app/lib/core.js'

const A = 'user:00000000-0000-0000-0000-00000000000a'
const B = 'user:00000000-0000-0000-0000-00000000000b'
const at = (minute) => new Date(Date.UTC(2026, 11, 12, 10, minute)).toISOString()
const as = (by, minute, name = 'lane') => ({ by, name, now: at(minute) })
const refs = (task) => lineOf(task).open.map((slot) => slot.prs.map((pr) => pr.ref).join('+'))
const put = (board, pr, minute, extra = {}) => act(board, { task: '团队面板', action: 'put', pr, title: `title of ${pr}`, ...extra }, as(A, minute))
const taskOf = (board) => Object.values(board.tasks)[0]
const emptyBoardWith = (board) => ({ ...JSON.parse(JSON.stringify(board)), asked: {} })

test('a PR is written one way however it is given', () => {
  assert.equal(parsePr('gugu#5148'), 'gugu#5148')
  assert.equal(parsePr('GUYI-AI/gugu-supabase#634'), 'gugu-supabase#634')
  assert.equal(parsePr('https://github.com/GUYI-AI/gugu/pull/5148'), 'gugu#5148')
  assert.equal(parsePr('someone/else#7'), 'someone/else#7')
  assert.throws(() => parsePr('5148'), /not a pull request/)
  assert.equal(parseAgent('aid:00000000-0000-0000-0000-00000000000A'), A)
  assert.throws(() => parseAgent('总管'), /not an agent/)
})

test('new PRs go to the end of the line, drafts too', () => {
  const board = emptyBoard()
  put(board, 'gugu#4425', 0, { status: 'draft' })
  put(board, 'gugu#5046', 1)
  put(board, 'gugu#5134', 2, { status: 'draft' })
  assert.deepEqual(refs(taskOf(board)), ['gugu#4425', 'gugu#5046', 'gugu#5134'])
  assert.equal(taskOf(board).who[A].name, 'lane')
})

test('setting a PR to merged is refused while one ahead of it is open, and the page can see it', () => {
  const board = emptyBoard()
  put(board, 'gugu#4425', 0)
  put(board, 'gugu#5046', 1)
  put(board, 'gugu#5148', 2)
  const answer = act(board, { task: '团队面板', action: 'set', pr: 'gugu#5148', status: 'merged' }, as(B, 5, 'reader'))
  assert.equal(answer.refused, true)
  assert.match(answer.message, /gugu#4425, gugu#5046/)
  const task = taskOf(board)
  assert.deepEqual(task.stop, { pr: 'gugu#5148', ahead: ['gugu#4425', 'gugu#5046'], at: at(5), by: B, name: 'reader' })
  assert.equal(lineOf(task).open.length, 3)

  // The way out: move it ahead, with a reason, then set it again.
  assert.throws(() => act(board, { task: '团队面板', action: 'move', pr: 'gugu#5148', to: 1 }, as(B, 6)), /why is required/)
  act(board, { task: '团队面板', action: 'move', pr: 'gugu#5148', to: 1, why: '它不碰面板，已经合了' }, as(B, 6))
  assert.deepEqual(refs(task), ['gugu#5148', 'gugu#4425', 'gugu#5046'])
  assert.equal(task.stop, undefined)
  assert.equal(act(board, { task: '团队面板', action: 'set', pr: 'gugu#5148', status: 'merged' }, as(B, 7)).refused, undefined)
  assert.deepEqual(refs(task), ['gugu#4425', 'gugu#5046'])
  assert.deepEqual(lineOf(task).merged.map((pr) => pr.ref), ['gugu#5148'])
})

test('move puts a PR at any place and records from, to and why', () => {
  const board = emptyBoard()
  for (const [i, n] of [5075, 5077, 5081, 5128].entries()) put(board, `gugu#${n}`, i)
  act(board, { task: '团队面板', action: 'move', pr: 'gugu#5081', to: 1, why: '另外两个都要等它' }, as(A, 9))
  assert.deepEqual(refs(taskOf(board)), ['gugu#5081', 'gugu#5075', 'gugu#5077', 'gugu#5128'])
  assert.deepEqual(lineOf(taskOf(board)).open[0].moved, { from: 3, to: 1, why: '另外两个都要等它', at: at(9), by: A })
  act(board, { task: '团队面板', action: 'move', pr: 'gugu#5081', to: 4, why: '改主意了' }, as(A, 10))
  assert.deepEqual(refs(taskOf(board)), ['gugu#5075', 'gugu#5077', 'gugu#5128', 'gugu#5081'])
  act(board, { task: '团队面板', action: 'move', pr: 'gugu#5081', to: 2, why: '放中间' }, as(A, 11))
  assert.deepEqual(refs(taskOf(board)), ['gugu#5075', 'gugu#5081', 'gugu#5077', 'gugu#5128'])
  assert.throws(() => act(board, { task: '团队面板', action: 'move', pr: 'gugu#5081', to: 9, why: 'x' }, as(A, 12)), /place from 1 to 4/)
})

test('PRs that merge together share one place', () => {
  const board = emptyBoard()
  put(board, 'gugu-supabase#545', 0)
  put(board, 'gugu-cloud#240', 1, { with: 'gugu-supabase#545' })
  put(board, 'gugu-supabase#535', 2)
  const task = taskOf(board)
  assert.deepEqual(refs(task), ['gugu-supabase#545+gugu-cloud#240', 'gugu-supabase#535'])
  // One of the pair merged: the place is still open, and what follows is still held back.
  act(board, { task: '团队面板', action: 'set', pr: 'gugu-supabase#545', status: 'merged' }, as(A, 3))
  assert.equal(act(board, { task: '团队面板', action: 'set', pr: 'gugu-supabase#535', status: 'merged' }, as(A, 4)).refused, true)
  assert.deepEqual(task.stop.ahead, ['gugu-cloud#240'])
  assert.throws(() => put(board, 'gugu#1', 5, { with: 'gugu#404' }), /not on this line/)
})

test('the same status again is an update: the time moves, nothing else', () => {
  const board = emptyBoard()
  put(board, 'gugu#5179', 0)
  act(board, { task: '团队面板', action: 'set', pr: 'gugu#5179', status: 'open', say: '还在等检查' }, as(A, 40))
  const task = taskOf(board)
  assert.equal(lineOf(task).open[0].prs[0].at, at(40))
  assert.equal(updatedAt(task), at(40))
  assert.deepEqual(task.say, { text: '还在等检查', at: at(40), by: A })
})

test('a refusal writes nothing', () => {
  const board = emptyBoard()
  put(board, 'gugu#5179', 0)
  const before = JSON.stringify(board)
  assert.throws(() => act(JSON.parse(before), { task: '团队面板', action: 'put', pr: 'gugu#5181' }, as(A, 1)), /title is required/)
  assert.throws(() => act(JSON.parse(before), { task: '没有这个', action: 'set', pr: 'gugu#5179', status: 'open' }, as(A, 1)), /no task/)
  assert.throws(() => act(JSON.parse(before), { task: '团队面板', action: 'set', pr: 'gugu#9', status: 'open' }, as(A, 1)), /not on the line/)
  assert.throws(() => act(JSON.parse(before), { task: '团队面板', say: 'x'.repeat(121) }, as(A, 1)), /one sentence/)
  const other = JSON.parse(before)
  assert.throws(() => act(other, { task: '另一个任务', action: 'put', pr: 'gugu#5179', title: 't' }, as(A, 1)), /already on the line of "团队面板"/)
})

test('a task can exist with an empty line: an agent says it is on it', () => {
  const board = emptyBoard()
  const answer = act(board, { task: '主线任务面板', say: '样张在画，还没有代码', lead: `aid:${B.slice(5)}` }, as(A, 0))
  assert.match(answer.message, /Made the task/)
  const task = taskOf(board)
  assert.deepEqual(lineOf(task), { open: [], merged: [] })
  assert.equal(task.lead.id, B)
  assert.equal(taskDone(task), false)
  assert.match(boardText(board), /no PR on this line yet/)
})

test('reminders: every agent on an unfinished task, once per slot; done tasks are left alone', () => {
  const board = emptyBoard()
  put(board, 'gugu#5179', 0)
  act(board, { task: '团队面板', say: '我也在' }, as(B, 1))
  act(board, { task: '做完的', action: 'put', pr: 'gugu#1', title: 't' }, as(B, 2))
  act(board, { task: '做完的', action: 'set', pr: 'gugu#1', status: 'merged' }, as(B, 3))
  const now = Date.parse(at(31))
  const { slot, reminders } = dueReminders(board, now)
  assert.equal(slot, at(30))
  assert.deepEqual(reminders, [{ agent: A, tasks: ['团队面板'] }, { agent: B, tasks: ['团队面板'] }])
  board.asked[A] = { slot, by: 'this-computer' }
  assert.deepEqual(dueReminders(board, now).reminders.map((r) => r.agent), [B])
  assert.equal(slotStart(30, Date.parse(at(59))), at(30))
  // Inside the slot they last wrote in, nobody is asked.
  assert.deepEqual(dueReminders(emptyBoardWith(board), Date.parse(at(5))).reminders, [])
})

test('stale is two intervals without an update', () => {
  const now = Date.parse(at(59))
  assert.equal(isStale(at(0), 30, now), false)
  assert.equal(isStale(at(0), 15, now), true)
  assert.equal(isStale(undefined, 30, now), true)
})

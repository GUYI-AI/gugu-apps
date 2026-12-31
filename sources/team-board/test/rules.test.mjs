// The board's rules: who may record, what is lost, what is folded, who is asked.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as c from '../app/lib/core.js'
import { exportPage } from '../app/lib/export.js'
import { wordsFor } from '../app/words.js'

const t0 = Date.parse('2026-12-30T05:00:00Z'), at = new Date(t0).toISOString(), hour = 3600_000
const [lead, other, lane] = [1, 2, 3].map((n) => `user:${String(n).repeat(8)}-1111-1111-1111-111111111111`)
const board = () => ({ ...c.emptyBoard(), every: 30 })
const rec = (b, task, by = lead, when = at) => c.record(b, { task }, { by, now: when, leads: [lead, other] })
const only = (b) => Object.values(b.tasks)[0]

test('a lead is a member agent that is no sub-agent, whatever it is called', () => {
  const members = [{ id: lead, kind: 'agent', name: 'Ayaka' }, { id: lane, kind: 'agent', name: '起什么名字都没用' }, { id: other, kind: 'human', name: '人' }]
  const agents = [{ agentId: lead, parentAgentId: null }, { agentId: lane, parentAgentId: lead }, { agentId: other, parentAgentId: null }]
  assert.deepEqual(c.leadsOf(members, agents), [lead])
  assert.deepEqual(c.leadsOf(members, []), [])
})

test('only leads record; only the reporter changes a task', () => {
  const b = board()
  assert.throws(() => rec(b, { title: 'x' }, lane), /only a lead/)
  rec(b, { title: 'x' })
  assert.throws(() => rec(b, { title: 'x' }, other), /another reporter/)
  assert.throws(() => rec(b, { title: 'x', reporter: lane }), /is a lead/)
  rec(b, { title: 'x', reporter: other })
  assert.equal(only(b).reporter, other)
})

test('unfinished is never folded; silent for 12 hours it may be lost', () => {
  for (const state of ['doing', 'wait']) {
    const b = board(); rec(b, { title: 'x', state })
    assert.equal(c.isLost(only(b), t0 + 11 * hour), false)
    assert.equal(c.isLost(only(b), t0 + 500 * hour), true)
    assert.equal(c.isFolded(only(b), t0 + 500 * hour), false)
  }
  const b = board(); rec(b, { title: 'x', state: 'done' })
  assert.equal(c.isFolded(only(b), t0 + hour), false)
  assert.equal(c.isFolded(only(b), t0 + 13 * hour), true)
  assert.equal(c.isLost(only(b), t0 + 13 * hour), false)
})

test('lost ones are read first, longest silent on top', () => {
  const b = board()
  for (const [title, ago] of [['new', 1], ['lost', 20], ['lostest', 40]]) rec(b, { title }, lead, new Date(t0 - ago * hour).toISOString())
  assert.deepEqual(c.inReadingOrder(Object.values(b.tasks), t0).map((t) => t.title), ['lostest', 'lost', 'new'])
})

test('in progress is asked about however old; waiting and done are not; off asks nobody', () => {
  const b = board(); rec(b, { title: 'x' })
  assert.equal(c.dueReminders(b, t0 + 60_000).reminders.length, 0) // recorded in this slot
  assert.equal(c.dueReminders(b, t0 + 31 * 60_000).reminders.length, 1)
  assert.equal(c.dueReminders(b, t0 + 500 * hour).reminders.length, 1)
  for (const state of ['wait', 'done']) { rec(b, { title: 'x', state }); assert.equal(c.dueReminders(b, t0 + 500 * hour).reminders.length, 0) }
  rec(b, { title: 'x', state: 'doing' })
  assert.equal(c.dueReminders({ ...b, every: 0 }, t0 + 500 * hour).reminders.length, 0)
  assert.equal(c.emptyBoard().every, 0)
})

test('the exported page holds every item as text and asks nothing of anyone', () => {
  const b = board()
  rec(b, { title: '<img src=x onerror=1>', now: 'a & "b"' })
  rec(b, { title: 'over', state: 'done' })
  const page = exportPage(b, { t: wordsFor('en'), nameOf: () => '<Ada>', chat: 'Group', now: t0 })
  assert.match(page, /&lt;img src=x onerror=1&gt;/)
  assert.match(page, /a &amp; &quot;b&quot;/)
  assert.match(page, /&lt;Ada&gt;/)
  assert.match(page, />over</)
  assert.doesNotMatch(page, /<script|<img|<link| src=(?!x)/)
  assert.equal(page.includes(lead), false)
})

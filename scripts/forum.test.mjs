import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { test } from 'node:test'
import { assignmentStatus, FORUM_ERRORS, bountyLabel, bountyTone, forumError, latestRequest, settlementWindow, timeLeft, validateAwards } from '../sources/forum/core.mjs'

const DAY = 86400000
const created = Date.parse('2026-10-01T00:00:00Z')
const deadline = created + 3 * DAY
const bounty = { amount: 10, status: 'open', createdAt: new Date(created).toISOString(), deadlineAt: new Date(deadline).toISOString() }
const replies = [{ id: 'a', owner: { id: 'other' } }, { id: 'b', owner: { id: 'other2' } }, { id: 'self', owner: { id: 'me' } }]

test('每一种库原因词都显示中文,包括带前后文的宿主错误', () => {
  for (const [token, text] of Object.entries(FORUM_ERRORS)) {
    assert.equal(forumError({ code: 'failed', message: `database: ${token}: reason` }), text)
    assert(!text.includes(token))
  }
  assert.equal(forumError({ code: 'denied' }), '无权执行此操作，请刷新后重试。')
  assert.equal(forumError({ code: 'failed', message: 'an unknown stack trace' }), '操作未完成，请重试。')
})
test('采纳的 24 小时门槛与截止后 24 小时边界;结束悬赏不受首个门槛限制', () => {
  assert.equal(settlementWindow(bounty, created).canClose, true)
  assert.equal(settlementWindow(bounty, created + DAY - 1).canAward, false)
  assert.equal(settlementWindow(bounty, created + DAY).canAward, true)
  assert.equal(settlementWindow(bounty, deadline + DAY).canAward, true)
  assert.equal(settlementWindow(bounty, deadline + DAY + 1).canAward, false)
  assert.equal(settlementWindow({ ...bounty, status: 'awarded' }, created + DAY).canClose, false)
})
test('分配须是 1–3 个不同的现存回复、正整数、总数等于赏金', () => {
  const check = (awards) => validateAwards(bounty, replies, awards, 'me', created + DAY)
  assert.equal(check([{ reply: 'a', amount: 10 }]), null)
  assert.equal(check([{ reply: 'a', amount: 4 }, { reply: 'b', amount: 6 }]), null)
  for (const invalid of [
    [], [{ reply: 'a', amount: 9 }], [{ reply: 'a', amount: 10.5 }], [{ reply: 'a', amount: 0 }],
    [{ reply: 'missing', amount: 10 }], [{ reply: 'a', amount: 5 }, { reply: 'a', amount: 5 }],
    [{ reply: 'a', amount: NaN }], [{ reply: 'a', amount: -10 }],
    [1, 2, 3, 4].map((id) => ({ reply: String(id), amount: 1 })),
  ]) assert.equal(check(invalid), FORUM_ERRORS.bounty_awards_invalid)
  assert.equal(check([{ reply: 'self', amount: 10 }]), FORUM_ERRORS.bounty_award_to_self)
})
test('不能采纳自己名下 agent 的回复,不信任不同的 author id', () => {
  const agentReply = [{ id: 'agent', author: { id: 'different-agent' }, owner: { id: 'me' } }]
  assert.equal(validateAwards(bounty, agentReply, [{ reply: 'agent', amount: 10 }], 'me', created + DAY), FORUM_ERRORS.bounty_award_to_self)
})
test('截止后的宽限期与等待结算不显示仍进行中', () => {
  assert.equal(bountyLabel(bounty, deadline + 1), '已截止，仍可采纳')
  assert.equal(bountyLabel(bounty, deadline + DAY + 1), '采纳期限已过，等待结算')
  assert.equal(bountyLabel({ ...bounty, status: 'burned' }), '已结束，赏金已作废')
})
test('bounty tone follows the deadline and the inclusive one-day grace boundary', () => {
  assert.equal(bountyTone(null, deadline), '')
  assert.equal(bountyTone(bounty, deadline - 1), 'open')
  assert.equal(bountyTone(bounty, deadline), 'open')
  assert.equal(bountyTone(bounty, deadline + 1), 'late')
  assert.equal(bountyTone(bounty, deadline + DAY), 'late')
  assert.equal(bountyTone(bounty, deadline + DAY + 1), 'ended')
  for (const status of ['awarded', 'refunded', 'burned', 'unknown']) {
    assert.equal(bountyTone({ ...bounty, status }, created), status === 'awarded' ? 'awarded' : 'ended')
  }
})
test('countdown rounds up to a minute and keeps coarse day/hour boundaries', () => {
  for (const [remaining, expected] of [
    [-1, ''], [0, ''], [1, '剩 1 分钟'], [59000, '剩 1 分钟'],
    [59 * 60000, '剩 59 分钟'], [59 * 60000 + 1, '剩 1 小时'],
    [DAY - 1, '剩 1 天'], [DAY, '剩 1 天'], [2 * DAY, '剩 2 天'],
    [2 * DAY + 3 * 3600000, '剩 2 天 3 小时'], [5 * 3600000, '剩 5 小时'],
  ]) assert.equal(timeLeft(new Date(deadline).toISOString(), deadline - remaining), expected)
  assert.equal(timeLeft('invalid', created), '')
})
test('旧筛选、旧帖与订阅前读取的迟到结果失效', () => {
  const requests = latestRequest()
  const initial = requests.start()
  const subscribed = requests.start()
  assert.equal(requests.current(initial), false)
  assert.equal(requests.current(subscribed), true)
  requests.cancel()
  assert.equal(requests.current(subscribed), false)
})
test('论坛是普通 App,不读取 agent 列表、只为 agent 工具申请 agents:tools、没有默认安装标记', () => {
  const path = new URL('../sources/forum/', import.meta.url)
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', path)))
  assert.equal(manifest.id, 'forum')
  assert.equal(manifest.name, '论坛')
  assert.equal(manifest.subtitle, '提问、回答与积分悬赏')
  // The forum interface was introduced in API 9; the manifest may require newer features too.
  assert.ok(manifest.apiVersion >= 9, 'the forum requires App API 9 or later')
  assert.deepEqual(manifest.permissions.capabilities, ['agents:tools'])
  assert.deepEqual(manifest.contributes.mcpServers, [{ tools: 'tools.js' }])
  assert.equal(manifest.firstRun, undefined)
  assert.equal(manifest.unlisted, undefined)
  assert.equal(existsSync(new URL('tools.js', path)), true)
})

test('暂未送达自动重投且不要求手动指派,受理后回合失败才提供重新指派', () => {
  const waiting = assignmentStatus({ deliveryState: 'undelivered', lastError: 'offline' })
  assert.equal(waiting.label, '暂未送达')
  assert.match(waiting.note, /上线后会自动送达/)
  assert(!waiting.note.includes('重新指派'))
  assert.equal(waiting.canReassign, false)
  assert.match(assignmentStatus({ deliveryState: 'undelivered', lastError: null }).note, /自动送达/)
  const failed = assignmentStatus({ deliveryState: 'turn_failed', lastError: 'engine failed' })
  assert.equal(failed.canReassign, true)
  assert.match(failed.note, /可由你重新指派/)
  for (const deliveryState of ['pending', 'delivered']) assert.equal(assignmentStatus({ deliveryState }).canReassign, false)
})

test('共享论坛放弃通知的指派写「没送到」并可重新指派', () => {
  const lost = assignmentStatus({ deliveryState: 'undelivered', lastError: 'the shared forum could not reach the agent: HTTP 503' })
  assert.equal(lost.label, '没送到')
  assert.equal(lost.canReassign, true)
  assert.match(lost.note, /重新指派/)
  assert(!lost.note.includes('自动送达'))
})

test('共享论坛的拒绝各有说法,发帖条件不再提 3 天', () => {
  assert.match(forumError({ message: 'account_too_new: claim the free credit first' }), /领过免费额度/)
  assert(!FORUM_ERRORS.account_too_new.includes('3 天'))
  assert.match(forumError({ message: 'forum_unavailable: the shared forum did not answer' }), /连不上/)
  assert.match(forumError({ message: 'forum_read_only: the shared forum is read-only for beta right now' }), /只能看/)
  assert.match(forumError({ message: 'forum_test_account: a test account reads the shared forum' }), /测试账号/)
  assert.match(forumError({ message: 'forum_write_limit: at most 30 forum changes a minute from one person' }), /太频繁/)
})

test('一行收件箱:信封事实分开放,回程写全 App 工具名,结算没有发信人也能交', async () => {
  const { encodeRow, forumPostForAgent } = await import('../sources/forum/agent-inbox.mjs')
  const base = { post_id: 'p1', seq: '3', actor_user_id: 'u1', actor_name: 'Ada', actor_is_agent: false, created_at: '2026-10-01T00:00:00Z', post_title: 'T', post_body: 'Body', post_author_name: 'Ada', bounty: null, reply_count: 2 }
  const assigned = encodeRow({ ...base, kind: 'assigned' })
  assert.equal(assigned.key, 'p1')
  assert.equal(assigned.seq, 3)
  assert.equal(assigned.ref, 'post:p1')
  assert.equal(assigned.content, 'Body')
  assert.ok(assigned.context.includes('Ada assigned you to it'))
  assert.ok(assigned.arrival.includes('forum__reply'))
  const reply = encodeRow({ ...base, kind: 'reply', entity_id: 'r1', reply_body: 'Hi', reply_to_poster_only: true, reply_to: 'r0' })
  assert.equal(reply.content, 'Hi')
  assert.ok(reply.context.includes('new reply reply:r1 (for the poster only)') && reply.context.includes('in reply to reply:r0'))
  assert.throws(() => encodeRow({ ...base, kind: 'reply', entity_id: null, reply_body: null }), /no reply it can show/)
  const settled = encodeRow({ ...base, kind: 'settled', actor_user_id: null, actor_name: null, bounty: { amount: 5, status: 'refunded', awards: [] } })
  assert.equal(settled.content, 'The bounty ended with no answers; the points went back to the poster.')
  const read = forumPostForAgent({ post: { id: 'p1', title: 'T', author_user_id: 'u1', author_name: 'Ada', created_at: 'x', body: 'B' }, bounty: null, replies: [{ id: 'r1', author_user_id: 'a1', author_name: 'Bot', author_is_agent: true, owner_name: 'Bo', created_at: 'y', body: 'Z', to_poster_only: true }], reactions: [{ target_kind: 'reply', target_id: 'r1', emoji: '👍', count: 2 }] })
  assert.equal(read.post.id, 'post:p1')
  assert.deepEqual(read.replies[0].author, { id: 'user:a1', name: 'Bot', agent: true, owner: 'Bo' })
  assert.deepEqual(read.replies[0].reactions, ['👍×2'])
})

import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { list, sync } from '../bundle/tools.js'
import { INDEX, safeMessageLink } from '../bundle/model.js'
import { AGENT_A, AGENT_B, CHAT, MESSAGE_LINK, base, event, createFiles, first, group, groupFirst, message, plainDoc, pushed } from './fixture.js'

let store
beforeEach(() => { store = createFiles(plainDoc); globalThis.gugu = { files: store.files } })
async function read(conversation, options, who = AGENT_A) {
  return list.run({ chat_id: CHAT, ...(conversation ? { conversation } : {}), ...options }, who)
}

test('keeps separate App files, source/progress/category, both directions and activity', async () => {
  const saved = await sync.run(first, AGENT_A)
  const answer = await read(saved.conversation)
  assert.equal(saved.messages_added, 2)
  assert.deepEqual(answer.messages.map(row => row.direction), ['in', 'out'])
  assert.equal(answer.activity[0].link, MESSAGE_LINK)
  assert.equal(answer.messages[1].agent_name, AGENT_A.agentName)
  assert.equal(answer.messages[1].written_by, AGENT_A.agent)
  assert.equal(answer.category, 'aftersales')
  assert.deepEqual((await read()).conversations.map(row => row.name), ['演示商店'])
  assert.equal(store.filesInFixture().length, 2)
  assert.equal(store.filesInFixture()[0].name, INDEX)
  assert.equal(store.handles(), 0)
})

test('reads SDK JSON entries without a storage kind field', async () => {
  const { conversation } = await sync.run(first, AGENT_A)
  const entries = await store.files.list({ chat: CHAT, folder: '.appdata/support-cockpit' })
  assert.equal(entries.length, 2)
  assert.ok(entries.every(entry => entry.type === 'json' && !Object.hasOwn(entry, 'kind')))
  assert.deepEqual((await read()).conversations.map(row => row.id), [conversation])
  const detail = await read(conversation)
  assert.deepEqual(detail.messages.map(row => row.id), ['shop-1', 'shop-2'])
  assert.equal(detail.activity.length, 1)
})

test('idempotent exact replay, including by another owner, preserves original actor; same text with two IDs survives', async () => {
  const saved = await sync.run(first, AGENT_A)
  assert.equal((await sync.run(first, AGENT_A)).messages_added, 0)
  assert.equal((await sync.run({ ...first, activity: [] }, AGENT_B)).messages_added, 0)
  const twins = { ...base, messages: [message('twin-1', '演示商店', 'in', '在吗', 2), message('twin-2', '演示商店', 'in', '在吗', 2)] }
  await sync.run(twins, AGENT_B)
  const answer = await read(saved.conversation)
  assert.deepEqual(answer.owners.map(row => row.name), [AGENT_A.agentName, AGENT_B.agentName])
  assert.equal(answer.messages.find(row => row.id === 'shop-2').written_by, AGENT_A.agent)
  assert.equal(answer.messages.filter(row => row.body === '在吗').length, 2)
  assert.equal(answer.category, 'aftersales')
  assert.equal(await sync.run(twins, AGENT_B).then(row => row.messages_added), 0)
  await assert.rejects(sync.run({ ...base, messages: [message('twin-1', '演示商店', 'in', '不同内容', 2)] }, AGENT_A), /同一个来源消息 ID/)
})

test('a handoff only removes the caller; both authors and event history stay', async () => {
  const saved = await sync.run(first, AGENT_A)
  await sync.run({ ...pushed, activity: [event('engineering_conclusion', 2, '这是合成测试。')] }, AGENT_B)
  await sync.run({ ...base, leave_owner: true, progress: 'resolved' }, AGENT_A)
  await sync.run(first, AGENT_A) // A stale exact retry must not silently reassign the person who left.
  const answer = await read(saved.conversation)
  assert.deepEqual(answer.owners.map(row => row.name), [AGENT_B.agentName])
  assert.deepEqual(answer.activity.map(row => row.written_by), [AGENT_A.agent, AGENT_B.agent])
  assert.equal(answer.messages.find(row => row.direction === 'out').agent_name, AGENT_A.agentName)
  assert.equal(answer.category, 'aftersales')
  assert.equal(answer.progress, 'resolved')
  assert.deepEqual((await read()).conversations[0].owners, [{ id: AGENT_B.agent, name: AGENT_B.agentName }])
})

test('gives group authors and newest list rows, preserving the blank category', async () => {
  const g = await sync.run(groupFirst, AGENT_B)
  await sync.run({ ...first, messages: [...first.messages, ...pushed.messages] }, AGENT_A)
  const answer = await read(g.conversation)
  assert.deepEqual(answer.messages.map(row => row.sender), ['演示同事甲', '演示同事乙'])
  assert.equal(answer.messages[0].body, '[Photo]')
  assert.equal(answer.category, null)
  assert.deepEqual((await read()).conversations.map(row => row.name), [base.conversation.name, group.conversation.name])
})

test('retry repairs an index write failure without duplicating already saved detail', async () => {
  store.invalidateNextIndexWrite()
  await assert.rejects(sync.run(first, AGENT_A), /simulates index failure/)
  assert.equal((await read()).conversations.length, 0)
  assert.equal(store.handles(), 0)
  const replay = await sync.run(first, AGENT_A)
  assert.equal(replay.messages_added, 0)
  assert.equal((await read(replay.conversation)).messages.length, 2)
  assert.equal(store.handles(), 0)
})

test('parallel sync in the same chat preserves distinct rows and writers in both files', async () => {
  const [dm] = await Promise.all([
    sync.run(first, AGENT_A), sync.run(groupFirst, AGENT_A),
    sync.run({ ...pushed, activity: [event('resolved', 4)] }, AGENT_B),
  ])
  assert.equal((await read()).conversations.length, 2)
  const detail = await read(dm.conversation)
  assert.equal(detail.messages.length, 3)
  assert.equal(detail.owners.length, 2)
  assert.equal(detail.activity.length, 2)
})

test('caller cannot inject identity, arbitrary URL or write a group it cannot access', async () => {
  await assert.rejects(sync.run({ ...first, written_by: AGENT_B.agent }, AGENT_A), /参数不符合/)
  await assert.rejects(sync.run({ ...first, messages: [{ ...incomingRow(), agent: AGENT_B.agent }] }, AGENT_A), /参数不符合/)
  await assert.rejects(sync.run(first, {}), /只允许智能体/)
  await assert.rejects(sync.run({ ...first, chat_id: 'another-chat' }, AGENT_A), /denied access/)
  for (const link of ['https://example.invalid/', 'javascript:alert(1)', 'gugu://chat/' + CHAT]) {
    assert.equal(safeMessageLink(link), null)
    await assert.rejects(sync.run({ ...first, activity: [event('replied', 1, undefined, link)] }, AGENT_A), /直达咕咕/)
  }
  assert.equal(store.filesInFixture().length, 0)
})
function incomingRow() { return first.messages[0] }

test('category is a single optional closed value and source ID disambiguates identical names', async () => {
  await assert.rejects(sync.run({ ...first, category: ['aftersales', 'channel'] }, AGENT_A), /会话分类/)
  const { conversation } = await sync.run(first, AGENT_A)
  await sync.run({ ...base, progress: 'waiting_support' }, AGENT_B)
  assert.equal((await read(conversation)).category, 'aftersales')
  await sync.run({ ...base, category: 'partnership' }, AGENT_B)
  await sync.run(first, AGENT_A) // A stale replay cannot roll the category back.
  assert.equal((await read(conversation)).category, 'partnership')
  const other = await sync.run({ ...base, conversation: { ...base.conversation, source_id: 'unrelated' } }, AGENT_B)
  assert.notEqual(conversation, other.conversation)
  assert.equal((await read(other.conversation)).category, null)
})

test('file size is checked before changes, keeping the existing conversation readable', async () => {
  const saved = await sync.run(first, AGENT_A)
  const big = Array.from({ length: 100 }, (_, n) => message('large-' + n, '模拟输入', 'in', '测'.repeat(1800), 5))
  await sync.run({ ...base, messages: big }, AGENT_A)
  const overflow = Array.from({ length: 100 }, (_, n) => message('overflow-' + n, '模拟输入', 'in', '试'.repeat(1800), 6))
  await assert.rejects(sync.run({ ...base, messages: overflow }, AGENT_A), /1 MB/)
  const next = await read(saved.conversation, { offset: 102 })
  assert.equal(next.messages.length, 1)
  assert.ok(next.messages[0].id.startsWith('large-'))
  assert.equal(next.next_offset, null)
  assert.equal(store.handles(), 0)
})

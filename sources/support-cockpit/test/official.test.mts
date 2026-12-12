import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateOfficialManifest, officialStore } from './official-host.mts'
import { AGENT_A, AGENT_B, CHAT, first, groupFirst, event, message, base } from './fixture.js'

test('exact host manifest schema, negative control, app confinement and archive entries', validateOfficialManifest)

test('real Gugu tools-host + Yjs map proxy, isolated fixture files: stamp, replay, concurrent write, and handoff', async () => {
  const host = await officialStore()
  const sync = (data: object, agent = AGENT_A) => host.call('sync', data as Record<string, unknown>, agent)
  try {
    assert.deepEqual(await host.toolNames(), ['list', 'sync'])
    await assert.rejects(host.call('sync', first), /只允许智能体/)
    await assert.rejects(host.call('sync', { ...first, agentName: '伪造' }, AGENT_A), /参数不符合/)
    const initial = await sync(first)
    assert.equal(initial.messages_added, 2)
    const [again, group] = await Promise.all([
      sync({ ...first, activity: [], category: undefined }, AGENT_B), sync(groupFirst, AGENT_B),
    ])
    assert.equal(again.messages_added, 0)
    await sync({ ...base, messages: [message('t-1', '演示商店', 'in', '在吗', 3), message('t-2', '演示商店', 'in', '在吗', 3)],
      activity: [event('engineering_conclusion', 3)] }, AGENT_B)
    let item = await host.list({ conversation: initial.conversation }, AGENT_A)
    assert.equal(item.owners.length, 2)
    assert.equal(item.messages.filter((row: {body:string}) => row.body === '在吗').length, 2)
    assert.equal(item.messages[1].written_by, AGENT_A.agent)
    assert.equal(item.category, 'aftersales')
    assert.deepEqual((await host.list({ conversation: group.conversation }, AGENT_A)).messages.map((row: {sender:string}) => row.sender),
      ['演示同事甲', '演示同事乙'])
    await sync({ ...base, leave_owner: true }, AGENT_A)
    item = await host.list({ conversation: initial.conversation }, AGENT_A)
    assert.equal(item.category, 'aftersales')
    assert.deepEqual(item.activity.map((row: {written_by:string}) => row.written_by), [AGENT_A.agent, AGENT_B.agent])
    assert.deepEqual(item.owners, [{ id: AGENT_B.agent, name: AGENT_B.agentName }])
    const listed = await host.list({}, AGENT_A)
    assert.equal(listed.conversations.length, 2)
    assert.deepEqual(listed.conversations[0].owners, item.owners)
    assert.equal(host.store.handles(), 0)
    assert.equal(host.store.filesInFixture().length, 3)
    await assert.rejects(host.call('list', { chat_id: 'other' }, AGENT_A), /fixture denied access/)
    assert.ok(CHAT.length === 36)
  } finally { await host.close() }
})

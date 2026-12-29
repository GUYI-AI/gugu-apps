import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createBridge, sourceOf } from '../app/lib/bridge.js'
import { chunks, ilinkClient, parseIlink, textOf } from '../app/lib/ilink.js'
import { wordsFor } from '../app/lib/words.js'

const AGENT = 'user:agent'
const envelope = (text, head = 'route="extension" from_id="extension:wechat"') => `<gugu_delivery ${head}>\n<![CDATA[${text}]]>\n</gugu_delivery>`
const settle = () => new Promise((done) => setTimeout(done, 5))

/** gugu and WeChat, both stand-ins: the agent answers when the test says so. */
async function rig({ data = {}, locale = 'zh-CN' } = {}) {
  const files = new Map(Object.entries(data).map(([name, value]) => [name, JSON.stringify(value)]))
  const history = []
  const agent = { agentId: AGENT, title: 'A', status: 'idle', isGenerating: false }
  let turn = 0
  // A message to the agent opens a turn; `opens` says otherwise (it joins the one under way, or the agent wakes by itself).
  const say = (sender, text, { opens = sender === 'user' } = {}) => history.push({ messageId: `m${history.length}`, turnId: `t${opens ? ++turn : turn}`, sender, text })
  const gugu = {
    getContext: async () => ({ locale }),
    readData: async (name) => files.get(name) ?? null,
    writeData: async (name, content) => void files.set(name, content),
    broadcastToViews: async () => ({ delivered: 0 }),
    listAgents: async () => [{ ...agent }],
    dispatch: async (text) => { say('user', envelope(text)); return { id: 'x' } },
    readAgentHistory: async () => ({ messages: [...history], nextCursor: null }),
  }
  const sent = []
  const inbox = []
  let arrived = () => {}
  const ilink = {
    fail: 0,
    start: async () => {},
    stop: async () => {},
    typing: async () => {},
    send: async (_account, text) => { if (ilink.fail) { ilink.fail--; throw new Error('refused') } sent.push(text) },
    getUpdates: async () => {
      while (!inbox.length) await new Promise((done) => { arrived = done })
      return inbox.shift()
    },
    fetchQr: async () => ({ qrcode: 'q', url: 'https://liteapp.weixin.qq.com/q/x' }),
    pollQr: async () => ({ status: 'wait' }),
  }
  let time = 1_000_000
  const bridge = await createBridge({ gugu, ilink, sleep: () => new Promise((done) => setTimeout(done, 1)), now: () => time })
  const message = (id, text, from = 'me') => ({ message_id: id, from_user_id: from, message_type: 1, context_token: 'ctx', item_list: [{ type: 1, text_item: { text } }] })
  return {
    bridge, gugu, ilink, sent, history, agent, say,
    file: (name) => JSON.parse(files.get(name) || 'null'),
    pass: (ms) => { time += ms },
    async wechat(...messages) { inbox.push({ msgs: messages, get_updates_buf: 'next' }); arrived(); await settle() },
    message,
  }
}
const connected = { 'account.json': { botToken: 't', userId: 'me', baseUrl: 'https://a.weixin.qq.com', updatesBuf: '', seen: [] }, 'settings.json': { agentId: AGENT, push: false } }
async function listening(options = {}) {
  const r = await rig({ data: connected, ...options })
  void r.bridge.receive()
  return r
}

test('a WeChat message reaches the agent and the answer goes back, not what was said before', async () => {
  const r = await listening()
  r.say('assistant', 'said long ago')
  await r.wechat(r.message('1', 'hello'))
  assert.equal(r.history.at(-1).text, envelope('hello'))
  r.say('assistant', 'hi')
  await r.bridge.tick()
  assert.deepEqual(r.sent, ['hi'])
  await r.bridge.tick()
  assert.deepEqual(r.sent, ['hi'])
  assert.equal(r.file('account.json').updatesBuf, 'next')
})

test('a turn under way is sent when it ends, its last words only', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'hello'))
  r.say('assistant', 'let me check')
  r.agent.status = 'working'
  await r.bridge.tick()
  assert.deepEqual(r.sent, [])
  r.say('assistant', 'the answer')
  r.agent.status = 'idle'
  await r.bridge.tick()
  assert.deepEqual(r.sent, ['the answer'])
})

test('a turn that takes an hour is still answered', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'do the long thing'))
  r.agent.status = 'working'
  r.pass(60 * 60_000)
  await r.bridge.tick()
  r.say('assistant', 'done')
  r.agent.status = 'idle'
  await r.bridge.tick()
  assert.deepEqual(r.sent, ['done'])
})

const fromAgent = (text) => envelope(text, 'route="session-direct" from="B"')
const fromGroup = (text) => envelope(text, 'route="chat" from="C" chat="x" chat_kind="group"')
const scheduled = (text) => envelope(text, 'route="scheduled" from="Gugu"')

test('once the person goes on in gugu, answers stay there', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'hello'))
  r.say('assistant', 'for WeChat')
  await r.bridge.tick()
  r.say('user', 'typed here')
  r.say('assistant', 'for gugu')
  await r.bridge.tick()
  assert.deepEqual(r.sent, ['for WeChat'])
})

test('turns started by another agent, a group or a schedule are not answers to WeChat', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'hello'))
  r.say('assistant', 'for WeChat')
  for (const [from, text] of [[fromAgent, 'report'], [fromGroup, 'lunch?'], [scheduled, 'daily']]) {
    r.say('user', from(text))
    r.say('assistant', `about ${text}`)
  }
  await r.bridge.tick()
  assert.deepEqual(r.sent, ['for WeChat'])
  await r.bridge.handle({ type: 'push', push: true })
  r.say('user', scheduled('daily'))
  r.say('assistant', 'pushed')
  await r.bridge.tick()
  assert.deepEqual(r.sent, ['for WeChat', 'pushed'])
})

test('a turn the agent wakes to by itself goes where the turn before it went', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'run it in the background'))
  r.say('assistant', 'started')
  await r.bridge.tick()
  r.say('assistant', 'it finished', { opens: true })
  await r.bridge.tick()
  r.say('user', fromGroup('lunch?'))
  r.say('assistant', 'noon')
  r.say('assistant', 'the group\'s command finished', { opens: true })
  await r.bridge.tick()
  assert.deepEqual(r.sent, ['started', 'it finished'])
})

test('a group message that joins the turn answering WeChat does not take it over', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'hello'))
  r.say('user', fromGroup('lunch?'), { opens: false })
  r.say('assistant', 'for WeChat')
  await r.bridge.tick()
  assert.deepEqual(r.sent, ['for WeChat'])
})

test('the agent\'s own messages go out only with push on, after two quiet hours', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'hello'))
  await r.bridge.tick()
  r.pass(3 * 60 * 60_000)
  r.say('assistant', 'unasked, push off')
  await r.bridge.tick()
  await r.bridge.handle({ type: 'push', push: true })
  r.say('assistant', 'unasked, push on')
  await r.bridge.tick()
  assert.deepEqual(r.sent, ['unasked, push on'])
})

test('others and repeats are not passed on', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'from a stranger', 'them'), r.message('2', 'mine'))
  await r.wechat(r.message('2', 'mine'))
  assert.deepEqual(r.history.map((m) => m.text), [envelope('mine')])
})

test('a refused send is tried again, and given up after three tries', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'hello'))
  r.say('assistant', 'a')
  r.ilink.fail = 1
  await r.bridge.tick()
  await r.bridge.tick()
  assert.deepEqual(r.sent, ['a'])
  r.say('assistant', 'b')
  r.ilink.fail = 3
  for (let i = 0; i < 4; i++) await r.bridge.tick()
  assert.deepEqual(r.sent, ['a'])
  assert.deepEqual(r.file('watch.json').outbox, [])
})

test('with no agent chosen the person is told in WeChat', async () => {
  const r = await rig({ data: { ...connected, 'settings.json': { agentId: null } } })
  void r.bridge.receive()
  await r.wechat(r.message('1', 'hello'))
  assert.deepEqual(r.sent, [wordsFor('zh').noAgentNotice])
})

test('scan: the number from the phone is asked for, then the login is kept and listening starts', async () => {
  const r = await rig()
  const answers = [{ status: 'scaned' }, { status: 'need_verifycode' }]
  const codes = []
  r.ilink.pollQr = async (_base, _qr, code) => {
    codes.push(code)
    if (code) return { status: 'confirmed', bot_token: 't', ilink_bot_id: 'b', ilink_user_id: 'me', baseurl: 'https://z.weixin.qq.com' }
    return answers.shift() ?? { status: 'wait' }
  }
  const login = r.bridge.handle({ type: 'login' })
  while (r.file('state.json').phase !== 'verify') await settle()
  await r.bridge.handle({ type: 'code', code: '123456' })
  await login
  assert.equal(r.file('state.json').phase, 'connected')
  assert.equal(r.file('account.json').baseUrl, 'https://z.weixin.qq.com')
  assert.ok(codes.includes('123456'))
  await r.bridge.handle({ type: 'disconnect' })
  assert.equal(r.file('account.json'), null)
  assert.equal(r.file('state.json').phase, 'idle')
})

test('an expired code says so', async () => {
  const r = await rig()
  r.ilink.pollQr = async () => ({ status: 'expired' })
  await r.bridge.handle({ type: 'login' })
  assert.deepEqual([r.file('state.json').phase, r.file('state.json').reason], ['failed', 'expired'])
})

test('an expired login is shown as paused', async () => {
  const r = await rig({ data: connected })
  r.ilink.getUpdates = async () => { throw Object.assign(new Error('session timeout'), { errcode: -14 }) }
  r.bridge.receive().catch(() => {})
  await settle()
  assert.equal(r.file('state.json').health, 'paused')
  await r.bridge.handle({ type: 'disconnect' })
})

test('whose words a turn is', () => {
  assert.equal(sourceOf('hi'), 'gugu')
  assert.equal(sourceOf(envelope('x')), 'wechat')
  assert.equal(sourceOf(envelope('x', 'route="chat" chat_kind="dm"')), 'gugu')
  assert.equal(sourceOf(envelope('from_id="extension:wechat"', 'route="session-direct"')), null)
  assert.equal(sourceOf(envelope('<gugu_delivery from_id="extension:wechat">', 'route="session-direct"')), null)
  // Several that arrived together are one message.
  const together = (...each) => `<gugu_deliveries count="${each.length}" arrival="a > b">\n${each.join('\n')}\n</gugu_deliveries>`
  assert.equal(sourceOf(together(envelope('a', 'route="session-direct"'), envelope('b'))), 'wechat')
  assert.equal(sourceOf(together(envelope('a', 'route="session-direct"'), envelope('b', 'route="scheduled"'))), null)
})

test('WeChat wire: big ids stay whole, long text is cut, refusals are errors', async () => {
  assert.equal(parseIlink('{"message_id": 7469999999999999999}').message_id, '7469999999999999999')
  assert.deepEqual(chunks('aaaa\n\nbbbb', 6), ['aaaa', 'bbbb'])
  assert.equal(textOf({ item_list: [{ type: 3, voice_item: { text: '你好' } }, { type: 2 }] }, wordsFor('zh')), `你好\n${wordsFor('zh').mediaUnread}`)
  const client = ilinkClient(async () => new Response('{"ret":-14,"errmsg":"session timeout"}'))
  await assert.rejects(client.getUpdates({ baseUrl: 'https://a.weixin.qq.com', botToken: 't', updatesBuf: '' }), (error) => error.ret === -14)
})

test('an agent whose computer is off: the message is said not delivered, and why', async () => {
  const r = await listening()
  r.gugu.listAgents = async () => []
  r.gugu.dispatch = async () => { throw Object.assign(new Error('not read'), { code: 'failed' }) }
  await r.wechat(r.message('1', 'hello'))
  assert.deepEqual(r.sent, [wordsFor('zh-CN').computerOff])
  r.gugu.dispatch = async () => { throw Object.assign(new Error('gone'), { code: 'not-found' }) }
  await r.wechat(r.message('2', 'hello'))
  assert.equal(r.sent.at(-1), wordsFor('zh-CN').agentGone)
})

test('a computer lost while an answer is awaited is said once, after a minute, and the answer still comes', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'hello'))
  const there = r.gugu.listAgents
  r.gugu.listAgents = async () => []
  await r.bridge.tick()
  assert.deepEqual(r.sent, [])
  r.pass(61_000)
  await r.bridge.tick()
  await r.bridge.tick()
  assert.deepEqual(r.sent, [wordsFor('zh-CN').lostAgent])
  r.gugu.listAgents = there
  r.say('assistant', 'done')
  await r.bridge.tick()
  assert.equal(r.sent.at(-1), 'done')
})

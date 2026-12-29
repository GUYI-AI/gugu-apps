import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDecipheriv } from 'node:crypto'
import { createBridge } from '../app/lib/bridge.js'
import { chunks, ilinkClient, parseIlink, textOf } from '../app/lib/ilink.js'
import { uploadItem } from '../app/lib/media.js'
import { createFront } from '../app/lib/front.js'
import { createSender } from '../app/lib/send.js'
import { wordsFor } from '../app/lib/words.js'

const AGENT = 'user:agent'
const zh = wordsFor('zh-CN')
const delivered = (text) => ({ text, to: { agent: AGENT }, arrival: zh.arrival })
const settle = () => new Promise((done) => setTimeout(done, 5))

/** gugu and WeChat, both stand-ins. `send` is the App's tool, as the program runs it beside the background page. */
async function rig({ data = {}, locale = 'zh-CN', chatFiles = {}, account = new Map(), me = 'device:a', computers = [{ id: 'device:a', name: 'Mac', online: true }] } = {}) {
  const files = new Map(Object.entries(data).map(([name, value]) => [name, JSON.stringify(value)]))
  const told = []
  const agent = { agentId: AGENT, title: 'A', status: 'idle', isGenerating: false }
  const gugu = {
    getContext: async () => ({ locale }),
    readData: async (name) => files.get(name) ?? null,
    writeData: async (name, content) => void files.set(name, content),
    broadcastToViews: async () => ({ delivered: 0 }),
    listAgents: async () => [{ ...agent }],
    dispatch: async (text, options) => { told.push({ text, ...options }); return { id: 'x' } },
    computers: async () => computers.map((computer) => ({ screen: true, ...computer, thisComputer: computer.id === me })),
    account: {
      get: async (key) => account.get(key) ?? null,
      set: async (key, value) => void (value === null ? account.delete(key) : account.set(key, value)),
    },
    files: {
      open: async ({ id }) => {
        if (!chatFiles[id]) throw Object.assign(new Error('not yours'), { code: 'denied' })
        // As a program's handle is: its bytes come by a promise.
        return { entry: { name: chatFiles[id].name }, bytes: async () => new TextEncoder().encode(chatFiles[id].bytes), close: () => {} }
      },
    },
  }
  const sent = []
  const items = []
  const typed = []
  const inbox = []
  let arrived = () => {}
  const ilink = {
    fail: 0,
    start: async () => {},
    stop: async () => {},
    typing: async (_account, on) => void typed.push(on),
    send: async (account, text) => ilink.sendItem(account, { type: 1, text_item: { text } }, 'notice'),
    sendItem: async (account, item, clientId) => {
      if (ilink.fail && !--ilink.fail) throw Object.assign(new Error('sendmessage ret=1'), { ret: 1 })
      sent.push(item.text_item ? item.text_item.text : item)
      items.push({ clientId, token: account.contextToken })
    },
    getUpdates: async () => {
      while (!inbox.length) await new Promise((done) => { arrived = done })
      return inbox.shift()
    },
    fetchQr: async () => ({ qrcode: 'q', url: 'https://liteapp.weixin.qq.com/q/x' }),
    pollQr: async () => ({ status: 'wait' }),
  }
  let time = 1_000_000
  const now = () => time
  const bridge = await createBridge({ gugu, ilink, sleep: () => new Promise((done) => setTimeout(done, 1)), now })
  ilink.uploadUrl = async (_account, file) => ({ upload_param: `for ${file.to_user_id}` })
  const front = createFront({ gugu, ilink, now })
  const sender = createSender({ gugu, front, upload: async (slot, file) => ({ file: file.name, size: file.bytes.length, at: (await slot({})).upload_param }) })
  const message = (id, text, from = 'me') => ({ message_id: id, from_user_id: from, message_type: 1, context_token: 'ctx', item_list: [{ type: 1, text_item: { text } }] })
  return {
    bridge, gugu, ilink, sent, items, typed, told, agent, front, sender, account,
    send: (args, agentId = AGENT) => sender.send(args, { agent: agentId }),
    file: (name) => JSON.parse(files.get(name) || 'null'),
    pass: (ms) => { time += ms },
    async wechat(...messages) { inbox.push({ msgs: messages, get_updates_buf: 'next' }); arrived(); await settle() },
    message,
  }
}
const connected = { 'account.json': { botToken: 't', userId: 'me', baseUrl: 'https://a.weixin.qq.com', updatesBuf: '', seen: [] }, 'settings.json': { agentId: AGENT } }
async function listening(options = {}) {
  const r = await rig({ data: connected, ...options })
  void r.bridge.receive()
  return r
}

test('a WeChat message reaches the agent as it was written, how to answer told beside it, and the answer goes back', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'hello'))
  assert.deepEqual(r.told, [delivered('hello')])
  assert.equal(r.file('account.json').updatesBuf, 'next')
  assert.equal(await r.send({ text: 'hi' }), zh.sentToWeChat)
  assert.deepEqual(r.sent, ['hi'])
  assert.equal(r.items[0].token, 'ctx')
  assert.deepEqual(r.typed, [true, false])
})

test('the answer to a message has its token, even sent while the message is still being delivered', async () => {
  const r = await listening()
  r.gugu.dispatch = async () => { await r.send({ text: 'at once' }) }
  await r.wechat(r.message('1', 'hello'))
  assert.equal(r.items[0].token, 'ctx')
})

test('files go after the words, each as a message of its own', async () => {
  const r = await listening({ chatFiles: { f1: { name: 'a.png', bytes: 'xy' }, f2: { name: 'b.pdf', bytes: 'xyz' } } })
  await r.send({ text: 'look', files: ['f1', 'f2'] })
  assert.deepEqual(r.sent, ['look', { file: 'a.png', size: 2, at: 'for me' }, { file: 'b.pdf', size: 3, at: 'for me' }])
  assert.equal(new Set(r.items.map((item) => item.clientId)).size, 3)
})

test('a file the agent cannot open sends nothing', async () => {
  const r = await listening()
  await assert.rejects(r.send({ text: 'look', files: ['gone'] }), /not yours/)
  assert.deepEqual(r.sent, [])
})

test('the same content from the same agent within ten minutes is sent once', async () => {
  const r = await listening()
  await r.send({ text: 'done' })
  assert.match(await r.send({ text: 'done' }), /已经发过/)
  await r.send({ text: 'done' }, 'user:other')
  r.pass(10 * 60_000 + 1)
  await r.send({ text: 'done' })
  assert.deepEqual(r.sent, ['done', 'done', 'done'])
})

test('two calls at once are one message', async () => {
  const r = await listening()
  await Promise.all([r.send({ text: 'done' }), r.send({ text: 'done' })])
  assert.deepEqual(r.sent, ['done'])
})

test('a send that stops half way goes on from there, under the same ids', async () => {
  const r = await listening({ chatFiles: { f1: { name: 'a.png', bytes: 'x' } } })
  r.ilink.fail = 2
  await assert.rejects(r.send({ text: 'look', files: ['f1'] }), /共 2 条，已发出 1 条/)
  await r.send({ text: 'look', files: ['f1'] })
  assert.deepEqual(r.sent, ['look', { file: 'a.png', size: 1, at: 'for me' }])
  const ids = r.items.map((item) => item.clientId)
  assert.equal(ids[0].slice(0, -1), ids[1].slice(0, -1))
})

test('a long text is cut into several messages', async () => {
  const r = await listening()
  await r.send({ text: `${'a'.repeat(3000)}\n\n${'b'.repeat(3000)}` })
  assert.deepEqual(r.sent.map((text) => text.length), [3000, 3000])
})

test('nothing to send, no login and an expired login are said to the agent', async () => {
  const r = await rig()
  await assert.rejects(r.send({}), new RegExp(zh.nothingToSend))
  await assert.rejects(r.send({ text: 'hi' }), new RegExp(zh.notConnected))
  const c = await rig({ data: connected })
  c.ilink.sendItem = async () => { throw Object.assign(new Error('session timeout'), { errcode: -14 }) }
  await assert.rejects(c.send({ text: 'hi' }), new RegExp(zh.loginExpired))
})

test('waiting ends once something is sent: no notice after that', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'hello'))
  assert.ok(r.bridge.awaiting())
  await r.send({ text: 'hi' })
  r.agent.status = 'needs_user'
  await r.bridge.tick()
  assert.ok(!r.bridge.awaiting())
  assert.deepEqual(r.sent, ['hi'])
})

test('an agent that waits for the person is said once in WeChat', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'hello'))
  r.agent.status = 'needs_user'
  await r.bridge.tick()
  await r.bridge.tick()
  assert.deepEqual(r.sent, [zh.needsYou])
})

test('others and repeats are not passed on', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'from a stranger', 'them'), r.message('2', 'mine'))
  await r.wechat(r.message('2', 'mine'))
  assert.deepEqual(r.told, [delivered('mine')])
})

test('with no agent chosen the person is told in WeChat', async () => {
  const r = await rig({ data: { ...connected, 'settings.json': { agentId: null } } })
  void r.bridge.receive()
  await r.wechat(r.message('1', 'hello'))
  assert.deepEqual(r.sent, [zh.noAgentNotice])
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
  assert.equal(r.account.get('front'), 'device:a')
  await r.bridge.handle({ type: 'disconnect' })
  assert.equal(r.file('account.json'), null)
  assert.equal(r.file('state.json').phase, 'idle')
  assert.equal(r.account.get('front'), undefined)
})

test('a computer already connected records itself when nothing is recorded, and never over another', async () => {
  assert.equal((await rig({ data: connected })).account.get('front'), 'device:a')
  const account = new Map([['front', 'device:z']])
  const r = await rig({ data: connected, account })
  assert.equal(account.get('front'), 'device:z')
  await r.bridge.handle({ type: 'disconnect' })
  assert.equal(account.get('front'), 'device:z')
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

test('a computer lost while an answer is awaited is said once, after a minute', async () => {
  const r = await listening()
  await r.wechat(r.message('1', 'hello'))
  r.gugu.listAgents = async () => []
  await r.bridge.tick()
  assert.deepEqual(r.sent, [])
  r.pass(61_000)
  await r.bridge.tick()
  await r.bridge.tick()
  assert.deepEqual(r.sent, [zh.lostAgent])
})

test('a picture is encrypted, uploaded and named in the message', async () => {
  let asked, uploaded
  const slot = async (body) => { asked = body; return { upload_param: 'p q' } }
  const bytes = new TextEncoder().encode('a picture, longer than one block')
  const item = await uploadItem(slot, { name: 'a.PNG', bytes }, async (url, init) => {
    uploaded = { url, body: Buffer.from(init.body) }
    return new Response('', { headers: { 'x-encrypted-param': 'down' } })
  })
  assert.equal(uploaded.url, `https://novac2c.cdn.weixin.qq.com/c2c/upload?encrypted_query_param=p%20q&filekey=${asked.filekey}`)
  const decipher = createDecipheriv('aes-128-ecb', Buffer.from(asked.aeskey, 'hex'), null)
  assert.equal(Buffer.concat([decipher.update(uploaded.body), decipher.final()]).toString(), 'a picture, longer than one block')
  assert.deepEqual([asked.media_type, asked.rawsize, asked.filesize], [1, bytes.length, uploaded.body.length])
  assert.equal(Buffer.from(item.image_item.media.aes_key, 'base64').toString(), asked.aeskey)
  assert.deepEqual([item.type, item.image_item.media.encrypt_query_param, item.image_item.mid_size], [2, 'down', uploaded.body.length])
})

test('a video and any other file get their own kinds; a refused upload is not tried again', async () => {
  const slot = async () => ({ upload_full_url: 'https://novac2c.cdn.weixin.qq.com/u' })
  const ok = async () => new Response('', { headers: { 'x-encrypted-param': 'd' } })
  const video = await uploadItem(slot, { name: 'a.mp4', bytes: new Uint8Array(3) }, ok)
  const file = await uploadItem(slot, { name: '报告.pdf', bytes: new Uint8Array(3) }, ok)
  assert.deepEqual([video.type, video.video_item.video_size, file.type, file.file_item.file_name, file.file_item.len], [5, 16, 4, '报告.pdf', '3'])
  let tries = 0
  await assert.rejects(uploadItem(slot, { name: 'a.txt', bytes: new Uint8Array(1) }, async () => (tries++, new Response('', { status: 400 }))), /HTTP 400/)
  assert.equal(tries, 1)
  await assert.rejects(uploadItem(slot, { name: 'a.txt', bytes: new Uint8Array(1) }, async () => (tries++, new Response('', { status: 500 }))), /HTTP 500/)
  assert.equal(tries, 4)
})

/** Two computers of one person, one account: `other` reaches the tools of the App on `host`, as tools.js names them. */
async function twoComputers({ hostData = connected, chatFiles = {} } = {}) {
  const account = new Map()
  const computers = [{ id: 'device:a', name: 'Mac', online: true }, { id: 'device:b', name: 'Server', online: true, screen: false }]
  const host = await rig({ data: hostData, account, computers, me: 'device:a' })
  const other = await rig({ chatFiles, account, computers, me: 'device:b' })
  const tools = { upload_slot: (file) => host.front.uploadSlot(file), deliver: (message) => host.front.deliver(message) }
  const calls = []
  other.gugu.callProgram = async (tool, args, { device }) => {
    calls.push(`${device} ${tool}`)
    try {
      const answer = await tools[tool](JSON.parse(JSON.stringify(args)))
      return { content: [{ type: 'text', text: typeof answer === 'string' ? answer : JSON.stringify(answer) }] }
    } catch (error) {
      return { isError: true, content: [{ type: 'text', text: error.message }] }
    }
  }
  return { host, other, calls, computers, account }
}

test('an agent on another computer sends through the computer the account names, files and all', async () => {
  const { host, other, calls } = await twoComputers({ chatFiles: { f1: { name: 'a.png', bytes: 'xy' } } })
  assert.equal(await other.send({ text: 'hi', files: ['f1'] }), zh.sentToWeChat)
  assert.deepEqual(host.sent, ['hi', { file: 'a.png', size: 2, at: 'for me' }])
  assert.deepEqual(other.sent, [])
  assert.deepEqual(calls, ['device:a upload_slot', 'device:a deliver'])
  await other.send({ text: 'again' })
  assert.match(await other.send({ text: 'again' }), /已经发过/)
})

test('the computer WeChat is on being off, or none being recorded, is said to the agent', async () => {
  const { other, computers, account, calls } = await twoComputers()
  computers[0].online = false
  await assert.rejects(other.send({ text: 'later' }), new RegExp(zh.frontOffline('Mac')))
  account.clear()
  await assert.rejects(other.send({ text: 'hi' }), new RegExp(zh.notConnected))
  assert.deepEqual(calls, [])
})

test('what the computer WeChat is on cannot do is said by its name', async () => {
  const { other } = await twoComputers()
  for (const [code, said] of [['version-mismatch', zh.otherVersion('Mac')], ['unavailable', zh.noAnswer('Mac')], ['not-installed', zh.notConnected]]) {
    other.gugu.callProgram = async () => { throw Object.assign(new Error(code), { code }) }
    await assert.rejects(other.send({ text: code }), (error) => error.message === said)
  }
})

test('the front says it is not connected, or that WeChat refuses its login', async () => {
  const { host, other } = await twoComputers()
  host.ilink.sendItem = async () => { throw Object.assign(new Error('session timeout'), { errcode: -14 }) }
  await assert.rejects(other.send({ text: 'hi' }), new RegExp(zh.loginExpired))
  await host.gugu.writeData('account.json', '')
  await assert.rejects(other.send({ text: 'hello' }), new RegExp(zh.notConnected))
})

test('an account that cannot be read stops only a computer WeChat is not on', async () => {
  const { host, other } = await twoComputers()
  const denied = async () => { throw Object.assign(new Error('no publisher'), { code: 'denied' }) }
  host.gugu.account.get = denied
  other.gugu.account.get = denied
  await host.send({ text: 'hi' })
  assert.deepEqual(host.sent, ['hi'])
  await assert.rejects(other.send({ text: 'hi' }), /no publisher/)
})

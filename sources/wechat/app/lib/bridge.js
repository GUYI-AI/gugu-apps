// The whole bridge, on the computer the App is installed on (the agent may be on another): WeChat long poll -> the agent -> what it says -> back to WeChat.
// The background page runs it with `gugu` and the iLink client; tests run it with stand-ins.
import { chunks, textOf, LOGIN_BASE_URL, STALE_TOKEN } from './ilink.js'
import { wordsFor } from './words.js'

const REPLY_WINDOW_MS = 2 * 60 * 60_000
const PROMPT_MS = 10 * 60_000
const STALE_PAUSE_MS = 60 * 60_000
const RETRY_MS = 10_000
const SEND_TRIES = 3
// A computer may miss one listing and be there at the next: an agent gone from the list this long is said to be lost.
const LOST_MS = 60_000

/**
 * Whose words a `user` message of the agent's history is: `wechat` (delivered by this App), `gugu` (the person, typed or
 * in their chat with the agent), or null (another agent, a group, a schedule, the system). Several deliveries that
 * arrived together are one message holding one envelope each: WeChat's among them makes it WeChat's.
 */
export function sourceOf(text, appId = 'wechat') {
  const body = text.trimStart()
  if (!/^<gugu_deliver(y|ies)\s/.test(body)) return 'gugu'
  // Only the envelopes' own heads: what somebody wrote in a message is not one.
  const heads = body.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '').match(/<gugu_delivery\s[^>]*>/g) ?? []
  if (heads.some((head) => head.includes(`from_id="extension:${appId}"`))) return 'wechat'
  return heads.some((head) => head.includes('chat_kind="dm"')) ? 'gugu' : null
}

/** What each turn that has a message to answer is answering: `wechat`, `gugu`, or `other`. */
function askedBy(messages) {
  const turns = new Map()
  for (const message of messages) {
    if (message.sender !== 'user') continue
    // A message of somebody else's that joins a turn under way does not take it over.
    turns.set(message.turnId, sourceOf(message.text) ?? turns.get(message.turnId) ?? 'other')
  }
  return turns
}

export async function createBridge({ gugu, ilink, sleep = (ms) => new Promise((done) => setTimeout(done, ms)), now = Date.now }) {
  const words = wordsFor((await gugu.getContext()).locale)
  const read = async (name) => {
    const raw = await gugu.readData(name)
    return raw ? JSON.parse(raw) : null
  }
  let writes = Promise.resolve()
  const write = (name, value) => {
    const content = value === null ? '' : JSON.stringify(value)
    writes = writes.catch(() => {}).then(() => gugu.writeData(name, content))
    return writes
  }

  let account = await read('account.json')
  let settings = { agentId: null, push: false, ...(await read('settings.json')) }
  const freshWatch = () => ({ agentId: null, pending: false, seen: [], source: null, sourceAt: 0, awaiting: 0, told: false, lostAt: 0, lostTold: false, outbox: [] })
  let watch = { ...freshWatch(), ...(await read('watch.json')) }
  let state = { phase: account ? 'connected' : 'idle', health: 'ok', lastAt: (await read('state.json'))?.lastAt ?? null }
  const events = (await read('log.json')) ?? []

  const changed = () => gugu.broadcastToViews({ type: 'changed' })
  const setState = async (next) => {
    state = { ...state, ...next }
    await write('state.json', state)
    await changed()
  }
  /** Times and outcomes only: what was said is in the agent's conversation, not here. */
  const log = async (event, fields = {}) => {
    events.push({ at: new Date(now()).toISOString(), event, ...fields })
    events.splice(0, events.length - 200 > 0 ? events.length - 200 : 0)
    await write('log.json', events)
  }

  let queue = Promise.resolve()
  /** One thing at a time touches `watch`: a delivery, a look at the agent, a change of settings. */
  const exclusive = (work) => (queue = queue.catch(() => {}).then(work))
  const saveWatch = () => write('watch.json', watch)

  // -- the agent ---------------------------------------------------------------------------------------------------
  const watching = () => Boolean(account && settings.agentId && (settings.push
    || (watch.source === 'wechat' && now() - watch.sourceAt < REPLY_WINDOW_MS)
    // A long turn may answer well after it was asked.
    || (watch.awaiting && now() - watch.awaiting < REPLY_WINDOW_MS)
    || watch.outbox.length))
  /** While the person talks in WeChat or gugu: the answers to WeChat, and with push on what nobody asked for in gugu. */
  const forwards = (answering) => {
    const talking = watch.source && now() - watch.sourceAt < REPLY_WINDOW_MS
    if (!talking) return settings.push
    return watch.source === 'wechat' && (answering === 'wechat' || (settings.push && answering === 'other'))
  }

  /** From here on: what the agent said before is never sent to WeChat. */
  async function baseline() {
    const outbox = watch.agentId === settings.agentId ? watch.outbox : []
    watch = { ...freshWatch(), agentId: settings.agentId, outbox }
    try {
      watch.seen = (await gugu.readAgentHistory(settings.agentId)).messages.map((message) => message.messageId)
    } catch (error) {
      // Not readable now (the agent is not open): decide at the first read that works.
      watch.pending = true
      await log('history-unread', { code: error.code })
    }
  }

  async function notice(text) {
    await ilink.send(account, text).catch((error) => log('send-failed', { error: error.message }))
  }
  const typing = (on) => ilink.typing(account, on).catch((error) => log('typing-failed', { error: error.message }))

  async function deliver(text) {
    if (!settings.agentId) return notice(words.noAgentNotice)
    try {
      if (watch.agentId !== settings.agentId || !watching()) await baseline()
      await gugu.dispatch(text, { to: { agent: settings.agentId } })
    } catch (error) {
      await log('deliver-failed', { code: error.code, error: error.message })
      return notice(await whyNotDelivered(error))
    }
    watch.awaiting = now()
    Object.assign(watch, { told: false, lostAt: 0, lostTold: false })
    await saveWatch()
    await log('delivered')
    await typing(true)
  }

  /** An agent that is not listed is gone (`not-found`: every computer said so) or its computer cannot be reached. */
  async function whyNotDelivered(error) {
    const listed = await gugu.listAgents().then((all) => all.some((one) => one.agentId === settings.agentId), () => true)
    if (listed) return words.deliverFailed
    return error.code === 'not-found' ? words.agentGone : words.computerOff
  }

  /** The agent left the list while a WeChat message waits for its answer: said once, when it stays away. */
  async function lost() {
    if (!watch.awaiting || watch.lostTold) return
    watch.lostAt ||= now()
    if (now() - watch.lostAt >= LOST_MS) {
      watch.lostTold = true
      await typing(false)
      await notice(words.lostAgent)
    }
    await saveWatch()
  }

  async function collect() {
    if (!watching()) return
    if (watch.agentId !== settings.agentId) await baseline()
    const agent = (await gugu.listAgents()).find((one) => one.agentId === settings.agentId)
    if (!agent) return lost()
    watch.lostAt = 0
    // A turn under way is read when it ends; one that waits for the person is read now.
    if (agent.status !== 'needs_user' && (agent.isGenerating || agent.status === 'working')) return
    const { messages } = await gugu.readAgentHistory(settings.agentId)
    if (watch.pending) {
      const ours = messages.findLastIndex((message) => message.sender === 'user' && sourceOf(message.text) === 'wechat')
      watch.seen = messages.slice(0, ours < 0 ? messages.length : ours).map((message) => message.messageId)
      watch.pending = false
    }
    const seen = new Set(watch.seen)
    // Of each turn its last words, as the chat shows: what the agent said between its steps stays on the computer.
    const said = new Map()
    const asked = askedBy(messages)
    let answering = 'other'
    for (const message of messages) {
      // A turn with no message of its own (the agent woke to a command it had left running) goes on with the one before.
      answering = asked.get(message.turnId) ?? answering
      if (seen.has(message.messageId)) continue
      seen.add(message.messageId)
      if (message.sender === 'user') {
        const source = sourceOf(message.text)
        if (source) Object.assign(watch, { source, sourceAt: now() })
      } else if (message.sender === 'assistant' && message.text.trim() && forwards(answering)) {
        said.set(message.turnId, message.text)
      }
    }
    watch.seen = [...seen].slice(-500)
    if (said.size) {
      watch.outbox.push({ text: [...said.values()].join('\n\n'), tries: 0, sent: 0 })
      watch.awaiting = 0
    } else if (agent.status === 'needs_user' && watch.awaiting && !watch.told) {
      watch.told = true
      await notice(words.needsYou)
    }
    await saveWatch()
    if (said.size) await typing(false)
  }

  async function drain() {
    while (account && watch.outbox.length) {
      const item = watch.outbox[0]
      const parts = chunks(item.text)
      try {
        for (; item.sent < parts.length; item.sent++) await ilink.send(account, parts[item.sent])
        watch.outbox.shift()
        await log('sent', { parts: parts.length })
        await setState({ lastAt: new Date(now()).toISOString() })
      } catch (error) {
        item.tries++
        await log('send-failed', { error: error.message, tries: item.tries })
        if (item.tries >= SEND_TRIES) watch.outbox.shift()
        else return saveWatch()
      }
      await saveWatch()
    }
  }

  /** One look: what the agent said since the last, then what waits to go out. */
  const tick = () => exclusive(async () => {
    try {
      await collect()
      await drain()
    } catch (error) {
      await log('watch-failed', { code: error.code, error: error.message })
    }
  })

  // -- WeChat ------------------------------------------------------------------------------------------------------
  let receiving = null
  async function receive() {
    const mine = account
    if (!mine || receiving === mine) return
    receiving = mine
    await ilink.start(mine).catch((error) => log('notify-failed', { error: error.message }))
    await log('listening')
    while (account === mine) {
      try {
        const answer = await ilink.getUpdates(mine)
        if (account !== mine) return
        if (state.health !== 'ok') await setState({ health: 'ok' })
        for (const message of answer.msgs ?? []) {
          // The bot is bound to the one person who scanned: nothing else is passed on.
          if (message.message_type === 2 || message.from_user_id !== mine.userId) continue
          if (message.context_token) mine.contextToken = message.context_token
          const id = String(message.message_id ?? message.create_time_ms)
          const text = textOf(message, words)
          if (!text || mine.seen.includes(id)) continue
          await log('received', { sentAt: message.create_time_ms ? new Date(Number(message.create_time_ms)).toISOString() : null })
          await setState({ lastAt: new Date(now()).toISOString() })
          await exclusive(() => deliver(text))
          mine.seen = [...mine.seen, id].slice(-200)
        }
        // Saved after delivery: a quit in between gets the message again rather than losing it.
        if (answer.get_updates_buf) mine.updatesBuf = answer.get_updates_buf
        if (account === mine) await write('account.json', mine)
        await sleep(500)
      } catch (error) {
        const stale = error.ret === STALE_TOKEN || error.errcode === STALE_TOKEN
        if (state.health !== (stale ? 'paused' : 'retrying')) await log('receive-failed', { error: error.message })
        await setState({ health: stale ? 'paused' : 'retrying' })
        await sleep(stale ? STALE_PAUSE_MS : RETRY_MS)
      }
    }
  }

  // -- login -------------------------------------------------------------------------------------------------------
  let attempt = 0
  let verifyCode
  async function login() {
    const mine = ++attempt
    const current = () => mine === attempt
    verifyCode = undefined
    await setState({ phase: 'loading', reason: undefined, wrongCode: false })
    try {
      const qr = await ilink.fetchQr()
      if (!current()) return
      await setState({ phase: 'qr', url: qr.url })
      let baseUrl = LOGIN_BASE_URL
      let failures = 0
      while (current()) {
        if (state.phase === 'verify' && !verifyCode) { await sleep(500); continue }
        let answer
        try {
          answer = await ilink.pollQr(baseUrl, qr.qrcode, verifyCode)
          failures = 0
        } catch (error) {
          if (++failures >= 3) throw error
          await sleep(2000)
          continue
        }
        if (!current()) return
        switch (answer.status) {
          case 'wait': break
          case 'scaned': verifyCode = undefined; await setState({ phase: 'scanned' }); break
          case 'scaned_but_redirect': if (answer.redirect_host) baseUrl = `https://${answer.redirect_host}`; break
          case 'need_verifycode': {
            const wrongCode = verifyCode !== undefined
            verifyCode = undefined
            await setState({ phase: 'verify', wrongCode })
            break
          }
          case 'expired': return fail('expired')
          case 'verify_code_blocked': return fail('verify_blocked')
          case 'binded_redirect': return fail('already_bound')
          case 'confirmed':
            if (!answer.bot_token || !answer.ilink_bot_id || !answer.ilink_user_id) return fail('protocol')
            account = { botToken: answer.bot_token, userId: answer.ilink_user_id, baseUrl: answer.baseurl || LOGIN_BASE_URL, updatesBuf: '', contextToken: null, seen: [] }
            watch = freshWatch()
            await write('account.json', account)
            await saveWatch()
            await setState({ phase: 'connected', health: 'ok', url: undefined, lastAt: null })
            await log('connected')
            return void receive()
          default: return fail('protocol')
        }
        await sleep(1000)
      }
    } catch (error) {
      await log('login-failed', { error: error.message })
      if (current()) await fail('network')
    }
  }
  const fail = (reason) => setState({ phase: 'failed', reason, url: undefined })

  async function disconnect() {
    const old = account
    account = null
    attempt++
    await write('account.json', null)
    await exclusive(async () => { watch = freshWatch(); await saveWatch() })
    await setState({ phase: 'idle', health: 'ok', lastAt: null })
    await log('disconnected')
    if (old) await ilink.stop(old).catch((error) => log('notify-failed', { error: error.message }))
  }

  async function configure(next) {
    await exclusive(async () => {
      const was = watching()
      settings = { ...settings, ...next }
      await write('settings.json', settings)
      if (account && settings.agentId && (watch.agentId !== settings.agentId || (next.push && !was))) await baseline()
      await saveWatch()
    })
    await changed()
  }

  /** What the App's page asks. */
  async function handle(message) {
    if (message.type === 'login') return login()
    if (message.type === 'code') { verifyCode = message.code; return }
    if (message.type === 'cancel') { attempt++; return setState({ phase: 'idle', url: undefined }) }
    if (message.type === 'agent') return configure({ agentId: message.agentId })
    if (message.type === 'push') return configure({ push: message.push === true })
    if (message.type === 'disconnect') return disconnect()
  }

  await setState(state)
  /** Something is expected soon: look often. */
  const awaiting = () => Boolean(watch.outbox.length || (watch.awaiting && now() - watch.awaiting < PROMPT_MS))
  return { handle, tick, receive, awaiting }
}

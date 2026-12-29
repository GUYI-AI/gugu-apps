// What the App does on the computer it is installed on: WeChat long poll -> the agent, and the login. The agent answers by
// calling the App's `send` tool (tools.js, lib/send.js). The background page runs this with `gugu` and the iLink client;
// tests run it with stand-ins.
import { textOf, LOGIN_BASE_URL, STALE_TOKEN } from './ilink.js'
import { claim, release } from './where.js'
import { wordsFor } from './words.js'

const REPLY_WINDOW_MS = 2 * 60 * 60_000
const PROMPT_MS = 10 * 60_000
const STALE_PAUSE_MS = 60 * 60_000
const RETRY_MS = 10_000
// A computer may miss one listing and be there at the next: an agent gone from the list this long is said to be lost.
const LOST_MS = 60_000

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
  let settings = { agentId: null, ...(await read('settings.json')) }
  /** A delivered message waiting for its answer: since when, and what has been said about the wait. */
  const noWait = () => ({ awaiting: 0, told: false, lostAt: 0, lostTold: false })
  let watch = { ...noWait(), ...(await read('watch.json')) }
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
  async function notice(text) {
    await ilink.send(account, text).catch((error) => log('send-failed', { error: error.message }))
  }
  const typing = (on) => ilink.typing(account, on).catch((error) => log('typing-failed', { error: error.message }))

  async function deliver(text) {
    if (!settings.agentId) return notice(words.noAgentNotice)
    const at = now()
    try {
      await gugu.dispatch(text, { to: { agent: settings.agentId }, arrival: words.arrival })
    } catch (error) {
      await log('deliver-failed', { code: error.code, error: error.message })
      return notice(await whyNotDelivered(error))
    }
    watch = { ...noWait(), awaiting: at }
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
    if (watch.lostTold) return
    watch.lostAt ||= now()
    if (now() - watch.lostAt >= LOST_MS) {
      watch.lostTold = true
      await typing(false)
      await notice(words.lostAgent)
    }
    await saveWatch()
  }

  /** While a message waits: has something been sent since, or is there something the person in WeChat should hear? */
  async function look() {
    if (!account || !watch.awaiting) return
    const answered = ((await read('sent.json'))?.lastAt ?? 0) >= watch.awaiting
    if (answered || now() - watch.awaiting >= REPLY_WINDOW_MS) {
      watch = noWait()
      await saveWatch()
      return changed()
    }
    const agent = (await gugu.listAgents()).find((one) => one.agentId === settings.agentId)
    if (!agent) return lost()
    watch.lostAt = 0
    if (agent.status === 'needs_user' && !watch.told) {
      watch.told = true
      await notice(words.needsYou)
    }
    await saveWatch()
  }

  const tick = () => exclusive(async () => {
    try {
      await look()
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
          // Saved before the agent hears the message: its answer is sent with this token.
          if (message.context_token && message.context_token !== mine.contextToken) {
            mine.contextToken = message.context_token
            await write('account.json', mine)
          }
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
            watch = noWait()
            await write('sent.json', null)
            await write('account.json', account)
            await saveWatch()
            await setState({ phase: 'connected', health: 'ok', url: undefined, lastAt: null })
            await log('connected')
            await record(() => claim(gugu, { over: true }))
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

  /** The account says where WeChat is connected (lib/where.js). Without it this computer still sends and receives. */
  const record = (write) => write().catch((error) => log('record-failed', { code: error.code, error: error.message }))

  async function disconnect() {
    const old = account
    account = null
    attempt++
    await write('account.json', null)
    await write('sent.json', null)
    await exclusive(async () => { watch = noWait(); await saveWatch() })
    await setState({ phase: 'idle', health: 'ok', lastAt: null })
    await log('disconnected')
    await record(() => release(gugu))
    if (old) await ilink.stop(old).catch((error) => log('notify-failed', { error: error.message }))
  }

  async function configure(next) {
    await exclusive(async () => {
      settings = { ...settings, ...next }
      await write('settings.json', settings)
    })
    await changed()
  }

  /** What the App's page asks. */
  async function handle(message) {
    if (message.type === 'login') return login()
    if (message.type === 'code') { verifyCode = message.code; return }
    if (message.type === 'cancel') { attempt++; return setState({ phase: 'idle', url: undefined }) }
    if (message.type === 'agent') return configure({ agentId: message.agentId })
    if (message.type === 'disconnect') return disconnect()
  }

  await setState(state)
  // Connected from before the account had it, or from before this App's publisher did.
  if (account) await record(() => claim(gugu))
  /** An answer is expected soon: look often. */
  const awaiting = () => Boolean(watch.awaiting && now() - watch.awaiting < PROMPT_MS)
  return { handle, tick, receive, awaiting }
}

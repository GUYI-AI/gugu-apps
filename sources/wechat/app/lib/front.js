// The front is the computer WeChat was scanned on: it keeps the login, and its background page receives. These run in the
// App's program there, for its own `send` and for the same App's program on the person's other computers.
import { STALE_TOKEN } from './ilink.js'
import { wordsFor } from './words.js'

/** The same words from the same agent within this long are one message: a call whose answer was lost may be made again. */
const SAME_MS = 10 * 60_000

export function createFront({ gugu, ilink, now = Date.now }) {
  const read = async (name) => {
    const raw = await gugu.readData(name)
    return raw ? JSON.parse(raw) : null
  }
  const words = async () => wordsFor((await gugu.getContext()).locale)

  async function login() {
    const account = await read('account.json')
    if (!account) throw new Error((await words()).notConnected)
    return account
  }

  /** WeChat's refusal in words the agent can act on. */
  async function refusal(error, sent, all) {
    const say = await words()
    if (error.ret === STALE_TOKEN || error.errcode === STALE_TOKEN) return new Error(say.loginExpired)
    return new Error(say.refused(sent, all, error.message))
  }

  // One at a time, so WeChat shows them in the order they were asked and `sent.json` has one writer.
  let queue = Promise.resolve()

  async function deliverOnce({ what, parts }) {
    const account = await login()
    const at = now()
    const log = (await read('sent.json')) ?? { items: [] }
    log.items = log.items.filter((item) => at - item.at < SAME_MS)
    let entry = log.items.find((item) => item.what === what)
    if (entry?.done) return (await words()).alreadySent(new Date(entry.at))
    if (!entry) log.items.push(entry = { what, at, sent: 0 })
    const save = () => gugu.writeData('sent.json', JSON.stringify(log))
    await save()
    try {
      // From the first part not yet accepted, under the ids of the first try.
      while (entry.sent < parts.length) {
        await ilink.sendItem(account, parts[entry.sent], `gugu-weixin-${entry.at}-${what}-${entry.sent}`)
        entry.sent++
        log.lastAt = now()
        await save()
      }
    } catch (error) {
      throw await refusal(error, entry.sent, parts.length)
    }
    entry.done = true
    await save()
    await ilink.typing(account, false).catch(() => {})
    return (await words()).sentToWeChat
  }

  return {
    /** Whether WeChat is connected on this computer, and its login still good. */
    async status() {
      const connected = Boolean(await read('account.json')) && (await read('state.json'))?.health !== 'paused'
      return { connected }
    },
    /** Where WeChat takes a file: asked with the login, used by whoever holds the file. */
    async uploadSlot(file) {
      const account = await login()
      const { upload_param, upload_full_url } = await ilink.uploadUrl(account, { ...file, to_user_id: account.userId })
      return { upload_param, upload_full_url }
    },
    deliver: (message) => (queue = queue.catch(() => {}).then(() => deliverOnce(message))),
  }
}

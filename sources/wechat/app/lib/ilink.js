// WeChat ClawBot (Tencent iLink) over HTTP: QR login, long poll, send, typing.
// Ported from Tencent/openclaw-weixin (MIT, see LICENSE.openclaw-weixin): src/api/api.ts and src/auth/login-qr.ts.

export const LOGIN_BASE_URL = 'https://ilinkai.weixin.qq.com'
export const TEXT_LIMIT = 4000
/** The server's "this login is no longer valid"; the official client pauses the account for an hour. */
export const STALE_TOKEN = -14

const PROTOCOL = '2.4.10'
const CLIENT_VERSION = '132106' // 0x0002040A
const LONG_POLL_MS = 35_000
const CALL_MS = 15_000
const BASE_INFO = { channel_version: PROTOCOL, bot_agent: 'Gugu/wechat-app' }

/** uint64 ids do not survive JSON.parse: quote them first. */
export const parseIlink = (text) => JSON.parse(text.replace(/"(message_id|msg_id|svr_id)"\s*:\s*(\d+)/g, '"$1":"$2"'))

const timedOut = (error) => error?.name === 'TimeoutError' || error?.name === 'AbortError'

export function ilinkClient(fetchImpl = (...args) => fetch(...args)) {
  async function request(method, baseUrl, endpoint, { token, body, timeoutMs = CALL_MS } = {}) {
    const headers = { 'iLink-App-Id': 'bot', 'iLink-App-ClientVersion': CLIENT_VERSION }
    if (method === 'POST') {
      headers['Content-Type'] = 'application/json'
      headers.AuthorizationType = 'ilink_bot_token'
      headers['X-WECHAT-UIN'] = btoa(String(crypto.getRandomValues(new Uint32Array(1))[0]))
      if (token) headers.Authorization = `Bearer ${token}`
    }
    const response = await fetchImpl(new URL(endpoint, `${baseUrl.replace(/\/+$/, '')}/`).href, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
    })
    const text = await response.text()
    if (!response.ok) throw new Error(`${endpoint.split('?')[0]} HTTP ${response.status}`)
    return parseIlink(text)
  }

  const post = (account, endpoint, body, timeoutMs) =>
    request('POST', account.baseUrl, endpoint, { token: account.botToken, timeoutMs, body: { ...body, base_info: BASE_INFO } })

  /** `ret` / `errcode` other than 0 is a refusal the HTTP status does not say. */
  const accepted = (answer, what) => {
    if (answer.ret || answer.errcode) {
      throw Object.assign(new Error(`${what} ret=${answer.ret ?? '-'} errcode=${answer.errcode ?? '-'} ${answer.errmsg ?? ''}`), { ret: answer.ret, errcode: answer.errcode })
    }
    return answer
  }

  return {
    async fetchQr() {
      const answer = await request('POST', LOGIN_BASE_URL, 'ilink/bot/get_bot_qrcode?bot_type=3', { body: { local_token_list: [] } })
      if (!answer.qrcode || !answer.qrcode_img_content) throw new Error(`get_bot_qrcode ret=${answer.ret ?? '-'} ${answer.errmsg ?? ''}`)
      return { qrcode: answer.qrcode, url: answer.qrcode_img_content }
    },
    async pollQr(baseUrl, qrcode, verifyCode) {
      const code = verifyCode ? `&verify_code=${encodeURIComponent(verifyCode)}` : ''
      try {
        return await request('GET', baseUrl, `ilink/bot/get_qrcode_status?qrcode=${encodeURIComponent(qrcode)}${code}`, { timeoutMs: LONG_POLL_MS })
      } catch (error) {
        if (timedOut(error)) return { status: 'wait' }
        throw error
      }
    },
    async getUpdates(account) {
      try {
        return accepted(await post(account, 'ilink/bot/getupdates', { get_updates_buf: account.updatesBuf }, LONG_POLL_MS), 'getupdates')
      } catch (error) {
        if (timedOut(error)) return { msgs: [] }
        throw error
      }
    },
    /** One message of one item (text, picture, video, file). A send tried again keeps its `clientId`. */
    async sendItem(account, item, clientId = `gugu-weixin-${crypto.randomUUID()}`) {
      accepted(await post(account, 'ilink/bot/sendmessage', {
        msg: { from_user_id: '', to_user_id: account.userId, client_id: clientId, message_type: 2, message_state: 2, item_list: [item], context_token: account.contextToken || undefined },
      }), 'sendmessage')
    },
    send(account, text) {
      return this.sendItem(account, textItem(text))
    },
    async uploadUrl(account, file) {
      return accepted(await post(account, 'ilink/bot/getuploadurl', file), 'getuploadurl')
    },
    async typing(account, on) {
      const config = await post(account, 'ilink/bot/getconfig', { ilink_user_id: account.userId, context_token: account.contextToken ?? undefined })
      if (config.typing_ticket) await post(account, 'ilink/bot/sendtyping', { ilink_user_id: account.userId, typing_ticket: config.typing_ticket, status: on ? 1 : 2 })
    },
    start: (account) => post(account, 'ilink/bot/msg/notifystart', {}),
    stop: (account) => post(account, 'ilink/bot/msg/notifystop', {}),
  }
}

export const textItem = (text) => ({ type: 1, text_item: { text } })

/** A long text cut at paragraph or line breaks, each piece within the limit. */
export function chunks(text, limit = TEXT_LIMIT) {
  const parts = []
  let rest = text
  while (rest.length > limit) {
    let cut = rest.lastIndexOf('\n\n', limit)
    if (cut < limit / 2) cut = rest.lastIndexOf('\n', limit)
    if (cut < limit / 2) cut = limit
    parts.push(rest.slice(0, cut).trimEnd())
    rest = rest.slice(cut).replace(/^\n+/, '')
  }
  if (rest.trim()) parts.push(rest)
  return parts
}

/** One WeChat message as the words the agent gets; voice is WeChat's own transcript. */
export function textOf(message, words) {
  const parts = []
  for (const item of message.item_list ?? []) {
    const quoted = item.ref_msg?.message_item?.text_item?.text ?? item.ref_msg?.title
    if (quoted) parts.push(`> ${quoted.replace(/\n/g, '\n> ')}`)
    if (item.type === 1 && item.text_item?.text != null) parts.push(String(item.text_item.text))
    else if (item.type === 3) parts.push(item.voice_item?.text || words.voiceUnread)
    else if (item.type === 2 || item.type === 4 || item.type === 5) parts.push(words.mediaUnread)
  }
  return parts.join('\n').trim()
}

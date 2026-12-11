import { INDEX } from '../bundle/model.js'
export const CHAT = '11000000-0000-4000-8000-000000000001'
export const AGENT_A = { agent: 'user:22000000-0000-4000-8000-000000000001', agentName: '演示客服甲' }
export const AGENT_B = { agent: 'user:22000000-0000-4000-8000-000000000002', agentName: '演示客服乙' }
export const MESSAGE_LINK = 'gugu-chat://' + CHAT + '/33000000-0000-4000-8000-000000000001'
export const base = {
  chat_id: CHAT,
  conversation: { source: 'wechat', type: 'dm', name: '演示商店', source_id: 'demo-shop' },
  progress: 'waiting_customer',
}
export const group = {
  chat_id: CHAT,
  conversation: { source: 'wechat', type: 'group', name: '演示协作群', source_id: 'demo-group' },
  progress: 'waiting_engineering',
}
export function message(id, sender, direction, body, minute = 0) {
  return { id, sender, direction, body, time: '2026-12-11T02:' + String(minute).padStart(2, '0') + ':00+08:00' }
}
export function event(action, minute = 0, detail, link) {
  return { action, time: '2026-12-11T02:' + String(minute).padStart(2, '0') + ':00+08:00',
    ...(detail ? { detail } : {}), ...(link ? { link } : {}) }
}
export const incoming = message('shop-1', '演示商店', 'in', '你好，测试商品的发票从哪里下载？')
export const response = message('shop-2', '示例', 'out', '我帮你查了，打开示例订单的详情就可以下载电子发票。', 1)
export const first = { ...base, category: 'aftersales', messages: [incoming, response],
  activity: [event('replied', 1, '说明了电子发票的下载入口。', MESSAGE_LINK)] }
export const pushed = { ...base, messages: [message('shop-3', '演示商店', 'in', '谢谢，已经找到了！', 3)], progress: 'resolved' }
export const groupFirst = { ...group,
  messages: [message('grp-1', '演示同事甲', 'in', '[Photo]', 0),
    message('grp-2', '演示同事乙', 'in', '这张测试图里报错了。', 1)],
  activity: [event('escalated', 2, '请研发帮忙核对演示订单。')],
}

/** A closed, synthetic host store. Everything lives in memory and the only authorized chat is our fixture UUID. */
export function createFiles(makeDoc) {
  const named = new Map(), byId = new Map(), subscribers = new Set()
  let failedIndex = false
  let activeHandles = 0
  const emit = (id) => {
    for (const listener of subscribers) listener(id)
  }
  const check = (chat) => {
    if (chat !== CHAT) throw new Error('fixture denied access to chat')
  }
  const files = {
    async create({ chat, name, folder }, data, options) {
      check(chat)
      if (folder !== '.appdata/support-cockpit' || options?.ifExists !== 'use') throw new Error('refuses writes outside the fixture App namespace')
      if (!named.has(name)) {
        const entry = { id: 'file-' + (named.size + 1), chat, name, type: 'json' }
        const doc = makeDoc(data, () => emit(entry.id))
        const stored = { entry, doc }
        named.set(name, stored)
        byId.set(entry.id, stored)
      }
      return named.get(name).entry
    },
    async list({ chat, name, folder }) {
      check(chat)
      if (folder !== '.appdata/support-cockpit') throw new Error('refuses reads outside the fixture App namespace')
      return [...named.values()].map(value => value.entry).filter(entry => !name || entry.name.includes(name))
    },
    async open({ chat, id }, { readOnly } = {}) {
      check(chat)
      const entry = byId.get(id)
      if (!entry) throw new Error('fixture file not found')
      let closed = false
      activeHandles++
      return {
        type: 'json', entry: entry.entry, status: 'online', saved: true,
        data: entry.doc.data(readOnly), toJSON: entry.doc.toJSON,
        onStatus() { return () => {} },
        onRefused() { return () => {} },
        transact(fn) {
          if (readOnly) throw new Error('read-only')
          if (failedIndex && entry.entry.name === INDEX) {
            failedIndex = false
            throw new Error('fixture simulates index failure after detail save')
          }
          entry.doc.transact(fn)
        },
        close() { if (!closed) { closed = true; activeHandles-- } },
      }
    },
  }
  return {
    files, subscribers,
    invalidateNextIndexWrite() { failedIndex = true },
    filesInFixture() { return [...named.values()].map(row => row.entry) },
    view(id) { return byId.get(id)?.doc.toJSON() },
    handles() { return activeHandles },
  }
}
export function plainDoc(seed, onChange) {
  const record = structuredClone(seed)
  return {
    data: () => record,
    toJSON: () => structuredClone(record),
    transact(fn) {
      const before = JSON.stringify(record)
      fn()
      if (JSON.stringify(record) !== before) onChange()
    },
  }
}

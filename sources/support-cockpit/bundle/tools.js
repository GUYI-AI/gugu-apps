import { createHash } from 'node:crypto'
import { ACTIONS, CATEGORIES, FOLDER, INDEX, PROGRESS, activeOwners, assertLiveSize, assertVersion, byTime, detailName,
  indexKey, indexRows, jsonBytes, messageBody, ownerKey, safeMessageLink, sortRows } from './model.js'

const field = (maxLength) => ({ type: 'string', minLength: 1, maxLength })
const chatField = { ...field(64), format: 'gugu-chat', description: '存放驾驶舱数据的咕咕群，不是来源会话。' }
const originShape = {
  type: 'object', additionalProperties: false, required: ['source', 'type', 'name'],
  properties: { source: field(48), type: { enum: ['dm', 'group'] }, name: field(120), source_id: field(200) },
}
const messageShape = {
  type: 'object', additionalProperties: false, required: ['id', 'sender', 'direction', 'body', 'time'],
  properties: { id: field(200), sender: field(120), direction: { enum: ['in', 'out'] }, body: field(1800), time: { type: 'string', format: 'date-time' } },
}
const activityShape = {
  type: 'object', additionalProperties: false, required: ['action', 'time'],
  properties: { action: { enum: Object.keys(ACTIONS) }, time: { type: 'string', format: 'date-time' }, link: field(170), detail: field(300) },
}
const roomWrites = new Map()
const digest = (parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex')
const own = (object, key) => Object.hasOwn(object, key)
const stampedAgent = /^user:[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
function listInput(value, label) {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 100) throw new Error(label + '必须是至多 100 项的数组。')
  return value
}
const time = (value) => {
  const converted = Date.parse(value)
  if (typeof value !== 'string' || !/T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value) || !Number.isFinite(converted)) {
    throw new Error('时间要用含时区的 ISO 日期。')
  }
  return new Date(converted).toISOString()
}
const text = (value, limit, label) => {
  if (typeof value !== 'string' || value.length > limit || !value.trim()) throw new Error(label + '为空或太长。')
  return value
}

function scoped(input, allowed) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !allowed.includes(key))) {
    throw new Error('工具参数不符合约定，请检查字段。')
  }
}
function requireChat(input, call) {
  if (!stampedAgent.test(call?.agent ?? '') || typeof input?.chat_id !== 'string' || !input.chat_id) throw new Error('只允许智能体在获准的咕咕群操作驾驶舱。')
  call.signal?.throwIfAborted()
  return input.chat_id
}
function normalize(input, call) {
  scoped(input, ['chat_id', 'conversation', 'messages', 'activity', 'progress', 'category', 'leave_owner'])
  const origin = input.conversation
  scoped(origin, ['source', 'type', 'name', 'source_id'])
  if (!['dm', 'group'].includes(origin.type) || !own(PROGRESS, input.progress)) throw new Error('会话类型或进度不正确。')
  if (input.category !== undefined && !own(CATEGORIES, input.category)) throw new Error('会话分类不正确。')
  if (input.leave_owner !== undefined && typeof input.leave_owner !== 'boolean') throw new Error('退出负责必须是布尔值。')
  const source = text(origin.source, 48, '来源').trim().toLowerCase()
  const name = text(origin.name, 120, '会话名').trim()
  const sourceId = origin.source_id === undefined ? null : text(origin.source_id, 200, '来源 ID').trim()
  const id = digest([source, origin.type, sourceId === null ? 'name' : 'id', sourceId ?? name.normalize('NFC')])
  const written_by = call.agent
  const agent_name = typeof call.agentName === 'string' ? call.agentName.trim().slice(0, 120) : ''
  const metadata = { id, source, type: origin.type, name, source_id: sourceId }
  const messages = listInput(input.messages, '消息').map((row) => {
    scoped(row, ['id', 'sender', 'direction', 'body', 'time'])
    if (!['in', 'out'].includes(row.direction)) throw new Error('消息方向只能是 in 或 out。')
    return { id: text(row.id, 200, '消息 ID'), sender: text(row.sender, 120, '发送者').trim(), direction: row.direction,
      body: text(row.body, 1800, '消息'), time: time(row.time), written_by, agent_name }
  })
  const activity = listInput(input.activity, 'activity').map((row) => {
    scoped(row, ['action', 'time', 'link', 'detail'])
    if (!own(ACTIONS, row.action)) throw new Error('activity 类型不正确。')
    const link = row.link === undefined ? null : safeMessageLink(row.link)
    if (row.link !== undefined && !link) throw new Error('activity 链接必须直达咕咕的一条消息。')
    const stamp = time(row.time), detail = row.detail === undefined ? null : text(row.detail, 300, 'activity 内容')
    return { id: digest([row.action, stamp, link, detail, written_by]), action: row.action, time: stamp, link, detail, written_by, agent_name }
  })
  return { metadata, progress: input.progress, category: input.category,
    actor: { id: written_by, name: agent_name }, leave: input.leave_owner === true, messages, activity }
}

function serial(chat, action) {
  const job = (roomWrites.get(chat) ?? Promise.resolve()).catch(() => {}).then(action)
  roomWrites.set(chat, job)
  return job.finally(() => { if (roomWrites.get(chat) === job) roomWrites.delete(chat) })
}
async function openJson(chat, entry, readOnly = false) {
  const handle = await gugu.files.open({ chat, id: entry.id }, { readOnly })
  if (handle.type === 'json') return handle
  handle.close()
  throw new Error('驾驶舱数据文件不是可实时打开的 JSON。')
}
async function ensure(chat, name, initial = {}) {
  return gugu.files.create({ chat, folder: FOLDER, name }, initial, { ifExists: 'use' })
}

function waitSaved(file, signal) {
  signal?.throwIfAborted()
  if (file.status === 'gone') throw new Error('文件已无法访问。')
  if (file.saved && file.status === 'online') return Promise.resolve()
  return new Promise((resolve, reject) => {
    let offStatus, offRefused, timer
    const end = (error) => {
      clearTimeout(timer)
      offStatus?.(); offRefused?.()
      signal?.removeEventListener('abort', abort)
      if (error) reject(error)
      else resolve()
    }
    const abort = () => end(signal.reason ?? new Error('同步取消。'))
    timer = setTimeout(() => end(new Error('未收到保存确认。请用相同来源消息 ID 重试。')), 8000)
    offStatus = file.onStatus(() => {
      if (file.status === 'gone') end(new Error('文件已无法访问。'))
      else if (file.saved && file.status === 'online') end()
    })
    offRefused = file.onRefused(({ reason }) => end(new Error('咕咕未保存：' + reason + '。请用相同来源消息 ID 重试。')))
    signal?.addEventListener('abort', abort, { once: true })
    if (signal?.aborted) abort()
    else if (file.saved && file.status === 'online') end()
  })
}

function merge(current, incoming) {
  assertVersion(current)
  const messages = { ...current.messages }, activity = { ...current.activity }, owners = { ...current.owners }
  const fresh = { messages: {}, activity: {} }
  for (const message of incoming.messages) {
    const key = 'msg:' + message.id
    if (own(messages, key)) {
      const saved = messages[key]
      if (['id', 'sender', 'direction', 'body', 'time'].some(field => saved[field] !== message[field])) {
        throw new Error('同一个来源消息 ID 对应了不同内容，请核对后重试。')
      }
    } else messages[key] = fresh.messages[key] = message
  }
  for (const event of incoming.activity) {
    if (!own(activity, event.id)) activity[event.id] = fresh.activity[event.id] = event
  }
  const accepted = Object.keys(fresh.messages).length + Object.keys(fresh.activity).length
  const statusOnly = !incoming.messages.length && !incoming.activity.length
  if (incoming.leave && !current.conversation) throw new Error('这个会话还没有负责人。')
  const next = { ...current, version: 1, messages, activity, owners }
  if (accepted || statusOnly || !current.conversation) {
    next.conversation = incoming.metadata
    next.progress = incoming.progress
  }
  if (incoming.category !== undefined && (accepted || statusOnly || !current.conversation)) next.category = incoming.category
  const prior = owners[incoming.actor.id]
  const active = !incoming.leave && (!prior || prior.active || Boolean(accepted) || statusOnly)
  if (!prior || prior.active !== active || (incoming.actor.name && prior.name !== incoming.actor.name)) {
    next.owners[incoming.actor.id] = { id: incoming.actor.id, name: incoming.actor.name || prior?.name || '未命名智能体',
      active, changed_at: new Date().toISOString() }
  }
  return { next, fresh }
}

function writeRows(file, next, fresh, actor) {
  file.transact(() => {
    if (!file.data.version) file.data.version = 1
    if (!file.data.messages) file.data.messages = {}
    if (!file.data.activity) file.data.activity = {}
    if (!file.data.owners) file.data.owners = {}
    for (const [id, value] of Object.entries(fresh.messages)) if (!own(file.data.messages, id)) file.data.messages[id] = value
    for (const [id, value] of Object.entries(fresh.activity)) if (!own(file.data.activity, id)) file.data.activity[id] = value
    if (JSON.stringify(file.data.conversation) !== JSON.stringify(next.conversation)) file.data.conversation = next.conversation
    if (file.data.progress !== next.progress) file.data.progress = next.progress
    if (next.category !== undefined && file.data.category !== next.category) file.data.category = next.category
    const owner = next.owners[actor]
    if (JSON.stringify(file.data.owners[actor]) !== JSON.stringify(owner)) file.data.owners[actor] = owner
  })
}

function summary(next, fileId) {
  const lastMessage = Object.values(next.messages).sort(byTime).at(-1)
  const lastEvent = Object.values(next.activity).sort(byTime).at(-1)
  const brief = lastMessage ? Array.from(messageBody(lastMessage.body)).slice(0, 180).join('') : ''
  return { ...next.conversation, file_id: fileId, progress: next.progress, category: next.category ?? null,
    last_message: brief, last_message_id: lastMessage?.id ?? null, time: lastMessage?.time ?? lastEvent?.time ?? null,
    owners: next.owners ?? {} }
}

// Separate root keys avoid competing initial maps; neither disjoint rows nor different owners overwrite each other.
function indexPatch(doc, row) {
  assertVersion(doc)
  const tag = indexKey(row.id), previous = doc[tag]
  const { owners, ...metadata } = row
  const keepPreview = previous?.last_message_id &&
    (!row.last_message_id || (previous.time + ' ' + previous.last_message_id) > (row.time + ' ' + row.last_message_id))
  const patch = { version: 1, [tag]: keepPreview ? { ...metadata,
    time: previous.time, last_message: previous.last_message, last_message_id: previous.last_message_id } : metadata }
  for (const [id, owner] of Object.entries(owners)) {
    const key = ownerKey(row.id, id)
    if (!doc[key] || owner.changed_at >= doc[key].changed_at) patch[key] = owner
  }
  assertLiveSize({ ...doc, ...patch }, '会话列表')
  return patch
}
function writeIndex(index, row) {
  const patch = indexPatch(index.toJSON(), row)
  index.transact(() => {
    for (const [key, value] of Object.entries(patch)) {
      if (JSON.stringify(index.data[key]) !== JSON.stringify(value)) index.data[key] = value
    }
  })
}

async function syncChat(input, call) {
  const chat = requireChat(input, call)
  const incoming = normalize(input, call)
  return serial(chat, async () => {
    call.signal?.throwIfAborted()
    const index = await openJson(chat, await ensure(chat, INDEX))
    try {
      const thread = await openJson(chat, await ensure(chat, detailName(incoming.metadata.id),
        { version: 1, messages: {}, activity: {}, owners: {} }))
      try {
        const { next, fresh } = merge(thread.toJSON(), incoming)
        const indexDoc = index.toJSON()
        const row = summary(next, thread.entry.id)
        assertLiveSize(next, '会话文件')
        indexPatch(indexDoc, row)
        writeRows(thread, next, fresh, incoming.actor.id)
        await waitSaved(thread, call.signal)
        // Re-read the live thread after acknowledgement so a merged concurrent event is included.
        const projected = summary(thread.toJSON(), thread.entry.id)
        writeIndex(index, projected)
        await waitSaved(index, call.signal)
        return { conversation: row.id, progress: projected.progress, messages_added: Object.keys(fresh.messages).length, activity_added: Object.keys(fresh.activity).length }
      } finally { thread.close() }
    } finally { index.close() }
  })
}

function page(rows, offset, limit) {
  const items = []
  for (const item of rows.slice(offset, offset + limit)) {
    if (items.length && jsonBytes([...items, item]) > 6900) break
    items.push(item)
  }
  const next = offset + items.length
  return { items, next_offset: next < rows.length ? next : null }
}
async function readChat(input, call) {
  scoped(input, ['chat_id', 'conversation', 'limit', 'offset'])
  const chat = requireChat(input, call)
  const offset = input.offset ?? 0, limit = input.limit ?? 20
  if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 50) throw new Error('分页参数无效。')
  const files = await gugu.files.list({ chat, folder: FOLDER, name: INDEX })
  const indexEntry = files.find(file => file.name === INDEX && file.type === 'json')
  if (!indexEntry) return input.conversation ? { conversation: null, messages: [], activity: [], next_offset: null } : { conversations: [], next_offset: null }
  const index = await openJson(chat, indexEntry, true)
  try {
    const indexed = indexRows(index.toJSON())
    if (!input.conversation) {
      const rows = sortRows(indexed).map(({ file_id, last_message_id, owners, ...row }) => ({ ...row,
        owners: activeOwners(owners).map(({ id, name }) => ({ id, name })) }))
      const { items, next_offset } = page(rows, offset, limit)
      return { conversations: items, next_offset }
    }
    if (!/^[a-f0-9]{64}$/.test(input.conversation)) throw new Error('请使用 list 返回的会话 ID。')
    const row = indexed[input.conversation]
    if (!row) return { conversation: null, messages: [], activity: [], next_offset: null }
    const thread = await openJson(chat, { id: row.file_id }, true)
    try {
      const detail = thread.toJSON()
      assertVersion(detail)
      const tagged = [...Object.values(detail.messages).map(value => ({ channel: 'messages', value })),
        ...Object.values(detail.activity).map(value => ({ channel: 'activity', value }))].sort((a,b) => byTime(a.value,b.value))
      const { items, next_offset } = page(tagged, offset, limit)
      return { conversation: detail.conversation, progress: detail.progress, category: detail.category ?? null,
        owners: activeOwners(detail.owners).map(({ id, name }) => ({ id, name })),
        messages: items.filter(item => item.channel === 'messages').map(item => item.value),
        activity: items.filter(item => item.channel === 'activity').map(item => item.value), next_offset }
    } finally { thread.close() }
  } finally { index.close() }
}

export const sync = {
  description: '一次同步一件客服工作：以固定来源消息 ID 去重，用平台认定的调用智能体身份写入。不会读取或发送微信和咕咕消息。',
  inputSchema: { type: 'object', additionalProperties: false, required: ['chat_id', 'conversation', 'progress'], properties: {
    chat_id: chatField, conversation: originShape, messages: { type: 'array', maxItems: 100, items: messageShape },
    activity: { type: 'array', maxItems: 100, items: activityShape }, progress: { enum: Object.keys(PROGRESS) },
    category: { enum: Object.keys(CATEGORIES), description: '可选；省略时保留原分类。' },
    leave_owner: { type: 'boolean', description: 'true 只退出调用者自己的负责身份，不删历史。' },
  } },
  async run(input, call) { return syncChat(input, call) },
}
export const list = {
  description: '查驾驶舱会话和进度；指定会话 ID 时读消息和 activity。下一页用返回的 next_offset。',
  inputSchema: { type: 'object', additionalProperties: false, required: ['chat_id'], properties: {
    chat_id: chatField, conversation: { type: 'string', pattern: '^[a-f0-9]{64}$' },
    limit: { type: 'integer', minimum: 1, maximum: 50 }, offset: { type: 'integer', minimum: 0 },
  } },
  async run(input, call) { return readChat(input, call) },
}

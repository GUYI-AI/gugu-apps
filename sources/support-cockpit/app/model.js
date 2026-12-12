export const FOLDER = '.appdata/support-cockpit'
export const INDEX = 'index.support-cockpit.json'
export const LIVE_LIMIT = 1_000_000
export const PROGRESS = {
  waiting_support: '等客服',
  waiting_engineering: '等研发',
  waiting_customer: '等用户',
  resolved: '已解决',
}
export const ACTIONS = {
  replied: '已回复',
  escalated: '转给研发',
  engineering_conclusion: '研发给了结论',
  resolved: '已解决',
}
export const CATEGORIES = {
  presales: '售前',
  aftersales: '售后',
  channel: '渠道商',
  supplier: '供应商',
  partnership: '合作',
}
const SOURCES = { wechat: '微信', qq: 'QQ', dingtalk: '钉钉' }
export function sourceLabel(source) { return Object.hasOwn(SOURCES, source) ? SOURCES[source] : source }
export const indexKey = (conversation) => 'conversation:' + conversation
export const ownerKey = (conversation, owner) => 'owner:' + conversation + ':' + owner
export function indexRows(doc) {
  assertVersion(doc)
  const rows = {}
  for (const [key, row] of Object.entries(doc)) {
    if (key.startsWith('conversation:')) rows[row.id] = { ...row, owners: {} }
  }
  for (const [key, owner] of Object.entries(doc)) {
    const row = key.startsWith('owner:') ? rows[key.slice(6, 70)] : null
    if (row) row.owners[owner.id] = owner
  }
  return rows
}
export function activeOwners(owners) {
  return Object.values(owners ?? {}).filter(owner => owner.active).sort((a, b) =>
    a.name.localeCompare(b.name, 'zh-CN') || a.id.localeCompare(b.id))
}
export const detailName = (key) => 'conversation-' + key + '.support-cockpit.json'
const UUID = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}'
const INTERNAL = new RegExp('^gugu-chat://(' + UUID + ')/(' + UUID + ')/?$', 'i')
const EXTERNAL = new RegExp('^gugu(?:-beta|-dev)?://chat/(' + UUID + ')/message/(' + UUID + ')/?$', 'i')

export function safeMessageLink(value) {
  if (typeof value !== 'string') return null
  const parts = INTERNAL.exec(value.trim()) ?? EXTERNAL.exec(value.trim())
  return parts ? 'gugu-chat://' + parts[1].toLowerCase() + '/' + parts[2].toLowerCase() : null
}

const encoder = new TextEncoder()
export const jsonBytes = (value) => encoder.encode(JSON.stringify(value, null, 2)).length
export function assertLiveSize(doc, label) {
  if (jsonBytes(doc) >= LIVE_LIMIT) throw new Error(label + '已到 1 MB 实时更新上限，本次未写入。请先联系维护人。')
}
export function assertVersion(doc) {
  if (doc.version !== undefined && doc.version !== 1) throw new Error('数据版本不支持；请先更新客服驾驶舱。')
}
export function byTime(a, b) { return a.time.localeCompare(b.time) || a.id.localeCompare(b.id) }
export function sortRows(entries) {
  return Object.values(entries ?? {}).sort((a, b) =>
    (b.time ?? '').localeCompare(a.time ?? '') || a.name.localeCompare(b.name, 'zh-CN') || a.id.localeCompare(b.id))
}
export function messageBody(body) {
  return body.replaceAll('[Photo]', '[图片]')
}

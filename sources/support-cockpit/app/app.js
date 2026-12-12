import { ACTIONS, CATEGORIES, PROGRESS, activeOwners, assertVersion, byTime, indexRows, messageBody, safeMessageLink, sortRows, sourceLabel } from './model.js'

const $ = (selector) => document.querySelector(selector)
const api = window.gugu
const narrow = window.matchMedia('(max-width: 739px)')
const add = (tag, value, classes) => {
  const node = document.createElement(tag)
  if (value !== undefined && value !== null) node.textContent = value
  if (classes) node.className = classes
  return node
}
const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
let index, thread, chat, avatarsAllowed = false
let selected = null, activeFile = null, openRevision = 0

function labelTime(stamp) {
  const element = add('time')
  if (stamp) {
    element.dateTime = stamp
    const date = new Date(stamp)
    if (Number.isFinite(date.getTime())) {
      element.title = date.toLocaleString('zh-CN')
      element.append(add('gugu-time', dateFormat.format(date), null))
      element.firstElementChild.setAttribute('datetime', stamp)
    }
  }
  return element
}
function avatar(owner) {
  const node = add('span', null, 'owner-face')
  node.title = owner.name
  if (avatarsAllowed && customElements.get('gugu-avatar')) {
    const face = add('gugu-avatar')
    face.setAttribute('user', owner.id)
    face.setAttribute('size', 'xs')
    face.setAttribute('label', owner.name)
    node.append(face)
  } else {
    const mark = add('span', Array.from(owner.name)[0] ?? '·', 'avatar-fallback')
    mark.setAttribute('role', 'img')
    mark.setAttribute('aria-label', owner.name)
    node.append(mark)
  }
  return node
}
function status(message = '') {
  $('#status').hidden = !message
  $('#status').textContent = message
}
function error(message = '') {
  $('#error').hidden = !message
  $('#error').textContent = message
}
function fail(problem) {
  const message = problem?.message || String(problem)
  error(message)
  if (api?.reportError) api.reportError(message).catch(report => { error(message + '（报告失败：' + report.message + '）') })
}
function setView(view, focus = false) {
  $('main').dataset.view = view
  if (focus && narrow.matches) {
    if (view === 'list') $('#rows button[aria-current=true]')?.focus()
    else $('#' + (view === 'thread' ? 'thread' : 'activity') + '-title').focus()
  }
}
for (const button of document.querySelectorAll('[data-go]')) {
  button.addEventListener('click', () => setView(button.dataset.go, true))
}

function rowNode(row) {
  const li = add('li'), button = add('button', null, 'row-button')
  button.type = 'button'
  button.dataset.conversation = row.id
  button.setAttribute('aria-label', row.name)
  button.setAttribute('aria-current', String(row.id === selected))
  const tags = add('span', null, 'pills')
  tags.append(add('span', sourceLabel(row.source), 'pill source'))
  if (Object.hasOwn(CATEGORIES, row.category)) tags.append(add('span', CATEGORIES[row.category], 'pill category'))
  const progress = add('span', PROGRESS[row.progress], 'meta progress')
  progress.dataset.progress = row.progress
  const faces = add('span', null, 'avatars')
  for (const owner of activeOwners(row.owners)) faces.append(avatar(owner))
  button.append(add('strong', row.name, 'row-name'), labelTime(row.time),
    add('span', row.last_message || '—', 'meta preview'), faces, tags, progress)
  button.addEventListener('click', () => { setView('thread', true); select(row).catch(fail) })
  li.append(button)
  return li
}
function drawIndex() {
  const rows = sortRows(indexRows(index.toJSON()))
  const keep = document.activeElement?.dataset?.conversation
  if (!rows.some(row => row.id === selected)) selected = rows[0]?.id ?? null
  const box = $('#rows')
  box.replaceChildren(...rows.map(rowNode))
  if (keep) [...box.querySelectorAll('button')].find(button => button.dataset.conversation === keep)?.focus({ preventScroll: true })
  $('#list-empty').hidden = rows.length > 0
  const current = rows.find(row => row.id === selected)
  if (!current) setView('list')
  if (current?.file_id !== activeFile || !current && thread) select(current).catch(fail)
}

function messageNode(message, authorGroup) {
  const outgoing = message.direction === 'out'
  const li = add('li', null, 'message' + (outgoing ? ' out' : ''))
  const author = outgoing ? message.agent_name || '未命名智能体' : authorGroup ? message.sender : null
  if (author) li.append(add('strong', author, 'who'))
  li.append(add('p', messageBody(message.body), 'bubble'), labelTime(message.time))
  return li
}
function eventNode(item) {
  const node = add('li', null, 'event')
  node.append(add('strong', ACTIONS[item.action] ?? item.action), add('span', item.agent_name || '未命名智能体', 'who'), labelTime(item.time))
  if (item.detail) node.append(add('p', item.detail))
  const link = safeMessageLink(item.link)
  if (link && api?.openLink) {
    const jump = add('button', '查看咕咕消息', 'message-link')
    jump.type = 'button'
    jump.addEventListener('click', () => api.openLink(link).catch(fail))
    node.append(jump)
  }
  return node
}
function drawThread() {
  const content = thread?.toJSON()
  if (content) assertVersion(content)
  const conversation = content?.conversation
  $('#thread-title').textContent = conversation?.name ?? '消息'
  $('#show-activity').disabled = !conversation
  const messages = Object.values(content?.messages ?? {}).sort(byTime)
  const events = Object.values(content?.activity ?? {}).sort(byTime)
  const owners = activeOwners(content?.owners)
  $('#thread-empty').hidden = messages.length > 0
  $('#thread-empty').textContent = conversation ? '还没有消息' : '请选择会话'
  $('#activity-empty').hidden = events.length > 0
  $('#activity-empty').textContent = conversation ? '还没有动态' : '请选择会话'
  $('#owners-section').hidden = !conversation
  const lines = owners.map(owner => {
    const li = add('li')
    li.append(avatar(owner), add('span', owner.name))
    return li
  })
  $('#owners').replaceChildren(...(lines.length ? lines : [add('li', '暂未分配负责人', 'muted')]))
  const scroll = $('#thread-scroll')
  const nearEnd = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 44
  $('#messages').replaceChildren(...messages.map(message => messageNode(message, conversation?.type === 'group')))
  if (nearEnd) scroll.scrollTop = scroll.scrollHeight
  $('#events').replaceChildren(...events.map(eventNode))
}

async function select(row) {
  const fileId = row?.file_id ?? null
  selected = row?.id ?? null
  for (const button of $('#rows').querySelectorAll('button')) button.setAttribute('aria-current', String(button.dataset.conversation === selected))
  if (fileId === activeFile) return
  const revision = ++openRevision
  thread?.close()
  thread = null
  activeFile = fileId
  error()
  drawThread()
  if (!fileId) return
  $('#thread-title').textContent = row.name
  $('#thread-empty').textContent = '正在读消息…'
  try {
    const file = await api.files.open({ chat, id: fileId }, { readOnly: true })
    if (revision !== openRevision) { file.close(); return }
    if (file.type !== 'json') { file.close(); throw new Error('这条会话无法实时显示。') }
    thread = file
    thread.onChange(() => { try { drawThread() } catch (problem) { fail(problem) } })
    thread.onStatus(state => {
      if (state === 'gone') {
        thread.close()
        thread = null
        drawThread()
        error('会话文件已不可读。')
      } else if (state !== 'online') status('连接中断，等待恢复。')
      else if (index?.status === 'online') status()
    })
    drawThread()
  } catch (problem) {
    if (revision === openRevision) {
      activeFile = null
      $('#thread-empty').textContent = '读不到会话。'
      fail(problem)
    }
  }
}

async function start() {
  if (!api) throw new Error('请在咕咕打开客服驾驶舱。')
  const context = await api.getContext()
  chat = context.chat?.groupId ?? context.chat?.id
  avatarsAllowed = context.capabilities?.includes('chat:read') ?? false
  if (!chat || !context.file) throw new Error('请从存有驾驶舱数据的咕咕群打开。')
  index = await api.files.open(context.file, { readOnly: true })
  if (index.type !== 'json') { index.close(); throw new Error('驾驶舱列表无法实时打开。') }
  index.onChange(() => { try { drawIndex() } catch (problem) { fail(problem) } })
  index.onStatus(state => {
    if (state === 'gone') {
      void select(null)
      $('#rows').replaceChildren()
      error('你已无法读取会话列表。')
    } else if (state !== 'online') status('连接中断，等待恢复。')
    else if (thread?.status !== 'offline') status()
  })
  status(index.status === 'online' ? '' : '连接中断，等待恢复。')
  drawIndex()
}
window.addEventListener('pagehide', () => { openRevision++; thread?.close(); index?.close() }, { once: true })
start().catch((problem) => { status(); fail(problem) })

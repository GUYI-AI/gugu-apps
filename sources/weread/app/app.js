// The 微信读书 page: what you are reading, the lines you just marked, a book's notes by chapter; a search of WeRead's store
// and its recommendations (all of the page when nothing is being read yet). Every highlight can be
// taken into the conversation in one click (解释 / 换个角度 / 展开联想), drafted, never sent. Data comes from this App's
// program (server.mjs) through its page-only tools; the key is written to settings.json in the App's data folder.
import { h } from './dom.js'

const g = window.gugu
let ctx = await g.getContext()
g.onContextChanged?.((next) => { ctx = next })
const root = document.getElementById('root')
const SETTINGS_FILE = 'settings.json'
const KEY_PAGE = 'https://weread.qq.com/r/weread-skills'
const REFRESH_MS = 120_000

const icon = (name) => h('gugu-icon', { name })
const dot = () => h('span', { class: 'dot', text: ' · ' })
const TILE = ['#c8553d', '#3d6c8a', '#4a7a4c', '#7a5c99', '#b7832f', '#2f6f6a', '#8a3d5c', '#45505e']
const tint = (title) => TILE[[...String(title)].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % TILE.length]

let view = { name: 'loading' }
let home = null
let openId = null
let lastError = ''
// What is typed in the search box (kept across redraws), and WeRead's recommendations: asked for once the home page is
// up, so a slow or refused answer never holds the reading and the notes back.
let query = ''
let recs = null

async function program(name, args = {}) {
  const result = await g.callProgram(name, args)
  if (!result) throw Object.assign(new Error('微信读书 App 的工具没在运行：在 App 管理里打开它的「给智能体工具」权限'), { code: 'program' })
  const data = result.structuredContent ?? JSON.parse(result.content?.[0]?.text ?? '{}')
  if (result.isError) throw Object.assign(new Error(data.error ?? result.content?.[0]?.text ?? '出错了'), { code: data.code })
  return data
}

async function readSettings() {
  try {
    const parsed = JSON.parse((await g.readData(SETTINGS_FILE)) ?? '{}')
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)
      || (parsed.key != null && typeof parsed.key !== 'string')) throw new Error('Invalid settings')
    return parsed
  } catch {
    // Parser diagnostics can include the very key this file is meant to keep out of the page.
    throw new Error('没能读取微信读书设置，请重试。')
  }
}

function openLink(url) { g.openBrowserTab(url).catch(() => {}) }

let drafting = false

/**
 * Into the conversation's composer, drafted (the person sends). In a chat that chat; elsewhere (the App's own page) the
 * host asks where it goes first, and gathering the person's agents for that can take a moment: the button says so at
 * once and a second click waits instead of asking twice. A refusal is said on the page.
 */
async function draft(text, button) {
  if (drafting) return
  drafting = true
  const label = button?.lastChild?.textContent
  if (button) { button.setAttribute('aria-busy', 'true'); button.disabled = true; button.lastChild.textContent = ctx.chat ? '正在放进输入框…' : '正在打开发送位置…' }
  // Opened on its own (no chat), the host asks where it goes in a sheet; up to gugu 0.3.x that sheet opened under the
  // App's own page window, so nothing seemed to happen. Say where it is and how to skip it.
  const hint = ctx.chat ? null : setTimeout(() => notice('没看到「选择发送位置」的窗口？它可能被这个页面挡住了。在对话右侧点「+」打开微信读书，按钮就会直接放进那个对话的输入框。', 15000), 1500)
  try {
    await g.dispatch(text, { draft: true, ...(ctx.chat ? { to: { chat: ctx.chat.id } } : {}) })
  } catch (error) {
    notice(`没能放进输入框：${error.message}`)
  } finally {
    clearTimeout(hint)
    document.querySelector('.notice.pending')?.remove()
    drafting = false
    if (button?.isConnected) { button.removeAttribute('aria-busy'); button.disabled = false; button.lastChild.textContent = label }
  }
}

function notice(message, ms = 8000) {
  document.querySelector('.notice')?.remove()
  const line = h('p', { role: 'status', class: `notice${ms > 8000 ? ' pending' : ''}`, text: message })
  root.prepend(line)
  setTimeout(() => line.remove(), ms)
}

/** First line of every draft about a book: the agent reads the book itself before answering (owner, 11-27). */
const context = (book) => `（先用 weread_book_context 了解这本书再回答，bookId ${book.bookId}）\n`

const quote = (item) => [
  item.text ? `> ${item.text}` : null,
  `——《${item.book?.title ?? ''}》${item.chapter ? ` ${item.chapter}` : ''}`,
  ...(item.thoughts ?? []).map((t) => `我的想法：${t.text}`),
].filter(Boolean).join('\n') + '\n\n'

const ASKS = [
  ['解释这段', 'lightbulb', '请解释这段话，碰到专业概念讲清楚，必要时举例或推一遍。'],
  ['换个角度', 'message-square', '给我两三个不同、甚至相反的观点，各说依据。'],
  ['展开联想', 'sparkles', '它让你联想到哪些别的书、现实案例或我书架上的书？'],
]

// Cover pictures by their address, as data: URLs. The program fetches them (page_cover): the page itself may only load
// pictures from hosts the manifest declares, and WeRead's cover hosts are not documented. One that cannot be fetched
// stays the coloured tile with the title on it; why goes to the console once.
const covers = new Map()
const asked = new Map()
function coverOf(url) {
  if (!asked.has(url)) asked.set(url, program('page_cover', { url }).then((answer) => answer.data, (error) => { console.warn(`weread cover ${url}: ${error.message}`); return null })
    .then((data) => { covers.set(url, data); return data }))
  return asked.get(url)
}

function cover(book, size = '') {
  const tile = h('span', { class: `cover ${size}`, style: `background:${tint(book.title)}` }, h('span', { text: String(book.title).slice(0, 4) }))
  if (book.cover) {
    const draw = (data) => { if (data) tile.append(h('img', { src: data, alt: '' })) }
    if (covers.has(book.cover)) draw(covers.get(book.cover))
    else coverOf(book.cover).then(draw)
  }
  return tile
}

function top(extra = []) {
  return h('div', { class: 'top' }, h('img', { src: 'icon.png', alt: '' }), h('strong', { text: '微信读书' }),
    home ? h('small', { class: 'sync' }, icon('check'), '已连接 · 同步于 ', h('gugu-time', { datetime: home.at })) : null,
    h('span', { class: 'spacer' }), ...extra,
    h('button', { 'aria-label': '换 API Key', title: '换 API Key', onclick: () => show({ name: 'setup' }) }, icon('settings')),
    h('button', { 'aria-label': '刷新', title: '刷新', onclick: () => load(true) }, icon('refresh')))
}

/** The search box, on the home page and over the results: Enter or the button searches WeRead's store. */
function find() {
  const input = h('input', { type: 'search', placeholder: '搜书名、作者', 'aria-label': '搜书', value: query })
  input.addEventListener('input', () => { query = input.value })
  return h('form', { class: 'find', onsubmit: (e) => { e.preventDefault(); if (query.trim()) show({ name: 'search', keyword: query.trim() }) } },
    input, h('button', {}, icon('search'), '搜索'))
}

const readers = (n) => (n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, '')} 万人在读` : `${n} 人在读`)

/** A book from WeRead's store (a search hit, a recommendation): talk about it with the agent, or open it in WeRead. */
function storeRow(book) {
  const link = book.readerLink ?? book.deepLink
  const facts = [book.rating != null ? `推荐值 ${book.rating}%` : null, book.readers > 0 ? readers(book.readers) : null, book.soldout ? '已下架' : null].filter(Boolean).join(' · ')
  const about = book.reason || facts
  return h('li', {}, cover(book),
    h('div', {}, h('strong', { text: `《${book.title}》` }), h('span', { text: [book.author, book.category].filter(Boolean).join(' · ') }),
      about ? h('span', { class: 'why', text: about }) : null),
    h('span', { class: 'acts' },
      h('button', { onclick: (e) => draft(`${context(book)}我想了解《${book.title}》${book.author ? `（${book.author}）` : ''}：它讲什么，适合谁读，值不值得读？`, e.currentTarget) }, icon('message-circle'), h('span', { text: '聊聊这本' })),
      link ? h('button', { 'aria-label': '在微信读书打开', title: '在微信读书打开', onclick: () => openLink(link) }, icon('external-link')) : null))
}

async function loadRecs(more = false) {
  const shown = recs?.books ? recs : null
  recs = { ...(shown ?? {}), loading: true }
  if (more) render()
  try {
    let next = await program('weread_recommend', more && shown?.next ? { after: shown.next.after } : {})
    // The last batch has been seen: start over rather than show an empty list.
    if (more && next.books.length === 0) next = await program('weread_recommend', {})
    recs = next
  } catch (error) {
    recs = { ...(shown ?? {}), error: error.message }
  }
  if (view.name === 'home' && home) render()
}

/** 「为你推荐」: `count` of the batch on the page, and another batch on request. Nothing while it has not answered. */
function recommended(count) {
  if (!recs) { loadRecs(); return [] }
  if (!recs.books?.length) {
    if (recs.loading) return []
    // Said rather than left blank: an empty shelf's page is these recommendations, and WeRead may have none for it.
    return [h('h5', { text: '为你推荐' }), h('small', { class: 'none', ...(recs.error ? { role: 'alert' } : {}),
      text: recs.error ? `没取到推荐：${recs.error}` : '微信读书现在没有给出推荐。先搜一本想读的，读起来之后这里就会有。' })]
  }
  return [h('h5', { text: '为你推荐' }), h('ul', { class: 'list books' }, ...recs.books.slice(0, count).map(storeRow)),
    h('div', { class: 'more' }, h('button', { ...(recs.loading ? { disabled: '' } : {}), onclick: () => loadRecs(true) }, icon('refresh'), h('span', { text: recs.loading ? '正在换…' : '换一批' }))),
    ...(recs.error ? [h('small', { class: 'none', role: 'alert', text: `没取到推荐：${recs.error}` })] : [])]
}

function drawSearch() {
  const books = view.groups.flatMap((group) => group.books)
  root.replaceChildren(top(), find(),
    h('div', { class: 'row' }, h('button', { onclick: () => { query = ''; show({ name: 'home' }) } }, icon('arrow-left'), '返回'),
      books.length ? h('small', { text: `为你找到这些和「${view.keyword}」有关的书` }) : null),
    ...(books.length
      ? view.groups.flatMap((group) => [...(view.groups.length > 1 ? [h('h5', { text: group.title })] : []), h('ul', { class: 'list books' }, ...group.books.map(storeRow))])
      : [h('gugu-empty', { icon: 'search' }, h('strong', { text: `没有找到和「${view.keyword}」有关的书` }), h('small', { text: '换个关键词，检查错别字，或者用更短的词试试。' }))]),
    ...(view.next != null ? [h('div', { class: 'more' }, h('button', { ...(view.loading ? { disabled: '' } : {}), onclick: moreFound }, h('span', { text: view.loading ? '正在找…' : '再看一些' })))] : []),
    ...(view.error ? [h('p', { role: 'alert', text: view.error })] : []))
}

async function moreFound() {
  const asked = view
  asked.loading = true
  asked.error = ''
  drawSearch()
  try {
    const next = await program('weread_search', { keyword: asked.keyword, after: asked.next })
    for (const group of next.groups) {
      const same = asked.groups.find((g) => g.title === group.title)
      if (same) same.books.push(...group.books); else asked.groups.push(group)
    }
    asked.next = next.next
  } catch (error) {
    asked.error = error.message
  }
  asked.loading = false
  if (view === asked) drawSearch()
}

function minutes(seconds) {
  const m = Math.round((seconds ?? 0) / 60)
  return m >= 60 ? `${Math.floor(m / 60)} 小时 ${m % 60} 分钟` : `${m} 分钟`
}

function nowReading(book) {
  return h('section', { class: 'card now' }, cover(book, 'big'),
    h('div', { class: 'info' },
      h('h5', { text: '正在读' }),
      h('strong', { class: 'title', text: `《${book.title}》` }), h('small', { text: book.author }),
      book.progress != null ? h('div', { class: 'prog' }, h('progress', { value: book.progress, max: 100 }), h('small', { text: `${book.progress}%` })) : null,
      h('small', {}, ...[book.chapter?.title, book.readingSeconds > 0 ? `累计读了 ${minutes(book.readingSeconds)}` : null].filter(Boolean).flatMap((part, i) => (i ? [dot(), part] : [part]))),
      h('div', { class: 'row' },
        h('button', { onclick: () => show({ name: 'book', bookId: book.bookId, title: book.title }) }, icon('book-open'), '按书看笔记'),
        h('button', { class: 'primary', onclick: (e) => draft(`${context(book)}我正在读《${book.title}》${book.chapter ? `，读到${book.chapter.title}` : ''}。`, e.currentTarget) }, icon('message-circle'), h('span', { text: '聊聊这本书' })),
        book.readerLink ? h('button', { 'aria-label': '在微信读书打开', title: '在微信读书打开', onclick: () => openLink(book.readerLink) }, icon('external-link')) : null)))
}

function noteRow(item, { withBook = true } = {}) {
  const id = `${item.book?.bookId ?? ''}:${item.id}`
  const open = openId === id
  const toggle = () => { openId = open ? null : id; render() }
  return h('li', { class: open ? 'open' : '', tabindex: '0', onclick: (e) => { if (!e.target.closest('button')) toggle() },
    onkeydown: (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) toggle() } },
    h('div', { class: 'hl' },
      item.text ? h('p', { class: 'q', text: item.text }) : null,
      ...(item.thoughts ?? []).map((t) => h('p', { class: 'mine' }, icon('pencil'), t.text)),
      withBook ? h('small', {}, `《${item.book.title}》`, item.chapter ? dot() : null, item.chapter ?? '', item.at ? dot() : null, item.at ? h('gugu-time', { datetime: item.at }) : null) : null,
      open ? h('div', { class: 'asks' }, ...ASKS.map(([label, name, ask]) => h('button', { onclick: (e) => draft(context(item.book) + quote(item) + ask, e.currentTarget) }, icon(name), h('span', { text: label })))) : null))
}

function drawHome() {
  const [current, ...others] = home.reading
  if (openId === null && home.recent[0]) openId = `${home.recent[0].book.bookId}:${home.recent[0].id}`
  // Nothing being read and nothing marked: the page is for finding a book, so the recommendations come first and in full.
  const blank = !current && home.recent.length === 0
  root.replaceChildren(top(), find(),
    current ? nowReading(current) : h('gugu-empty', { icon: 'book-open', class: 'blank' }, h('strong', { text: '书架上还没有在读的书' }),
      h('small', { text: '搜一本想读的，或者从下面的推荐里挑一本。在微信读书里把它加入书架，或者读上几分钟，再点右上角的刷新，它就会出现在这里。' })),
    ...(blank ? recommended(6) : [h('h5', { text: '刚划的线' }),
      home.recent.length ? h('ul', { class: 'list hls' }, ...home.recent.map((item) => noteRow(item))) : h('small', { class: 'none', text: '还没有划线。在微信读书里划一句，这里就会出现。' })]),
    // Only what there is: replaceChildren draws a null it is handed as the word "null" (h() leaves one out, the DOM does not).
    ...(others.length ? [h('h5', { text: '也在读' }),
      h('ul', { class: 'list' }, ...others.map((b) => h('li', { tabindex: '0', role: 'button', onclick: () => show({ name: 'book', bookId: b.bookId, title: b.title }) },
        cover(b), h('div', {}, h('strong', { text: `《${b.title}》` }), h('span', { text: [b.author, b.chapter?.title].filter(Boolean).join(' · ') })),
        h('small', { text: b.progress != null ? `${b.progress}%` : '' }))))] : []),
    ...(blank ? [] : recommended(2)))
}

function drawBook(notes) {
  const book = { ...notes.book, title: notes.book.title || view.title }
  const count = notes.chapters.reduce((n, c) => n + c.items.length, 0)
  const ask = `请先用 weread_book_context 了解《${book.title}》（bookId ${book.bookId}），再用 weread_book_notes 读我在这本书里的全部划线和想法，按主题（不是按章节）整理成读书笔记：每个主题写要点、我的疑问、可以接着读什么。`
  root.replaceChildren(top([h('button', { onclick: () => show({ name: 'home' }) }, icon('arrow-left'), '返回')]),
    h('div', { class: 'bookhead' }, cover(book), h('div', {}, h('strong', { class: 'title', text: `《${book.title}》` }), h('small', { text: count ? `${book.author} · ${count} 条笔记` : book.author }))),
    count ? h('div', { class: 'row' },
      h('button', { class: 'primary', onclick: (e) => draft(ask, e.currentTarget) }, icon('sparkles'), h('span', { text: '让智能体整理成读书笔记' })),
      ctx.chat && ctx.chat.kind !== 'dm' ? h('button', { onclick: (e) => draft(`${ask}整理好后存进群文件夹「读书笔记/${book.title}.md」。`, e.currentTarget) }, icon('folder'), h('span', { text: '整理并存进群文件夹' })) : null)
      : h('gugu-empty', { icon: 'pencil' }, h('strong', { text: '这本书还没有划线和想法' }),
        h('small', { text: '在微信读书里划一句或写个想法，点右上角的刷新，就会出现在这里。' }),
        book.readerLink ? h('button', { onclick: () => openLink(book.readerLink) }, icon('external-link'), '去微信读书读这本') : null),
    ...notes.chapters.flatMap((c) => [h('h5', { text: c.title || '未分章' }),
      h('ul', { class: 'list hls' }, ...c.items.map((item) => noteRow({ ...item, book, chapter: c.title }, { withBook: false })))]),
    ...(notes.bookReviews.length ? [h('h5', { text: '书评' }), h('ul', { class: 'list hls' },
      ...notes.bookReviews.map((r, i) => noteRow({ id: `review${i}`, text: '', thoughts: [r], book, chapter: '' }, { withBook: false })))] : []))
}

function drawSetup(current = {}) {
  const input = h('input', { type: 'password', placeholder: 'wrk-…', 'aria-label': 'API Key', value: current.key ?? '' })
  const connect = async () => {
    const key = input.value.trim()
    if (!key) return input.focus()
    lastError = ''
    let settings
    try {
      settings = await readSettings()
    } catch (error) {
      lastError = error.message
      drawSetup({ key })
      return
    }
    await g.writeData(SETTINGS_FILE, JSON.stringify({ ...settings, key }))
    try {
      await program('page_status')
      show({ name: 'home' })
    } catch (error) {
      lastError = error.message
      drawSetup({ key })
    }
  }
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') connect() })
  root.replaceChildren(
    h('div', { class: 'top' }, h('img', { src: 'icon.png', alt: '' }), h('strong', { text: '微信读书' }), h('span', { class: 'spacer' }),
      home ? h('button', { onclick: () => show({ name: 'home' }) }, icon('arrow-left'), '返回') : null),
    h('gugu-empty', { icon: 'book-open' },
      h('strong', { text: '连上微信读书，读书时随时问智能体' }),
      h('small', { text: '用的是微信读书官方开放的接口（微信读书 Skill）。连上后，你在手机上划的线、写的想法，智能体都能读到。' }),
      h('ol', { class: 'steps' },
        h('li', {}, '在微信读书 App 打开「我 › 设置 › 微信读书 Skill」，或在浏览器打开 ',
          h('a', { href: KEY_PAGE, text: 'weread.qq.com/r/weread-skills', onclick: (e) => { e.preventDefault(); openLink(KEY_PAGE) } }), '，登录后复制 API Key（wrk- 开头）'),
        h('li', { text: '贴到下面，点连接' })),
      h('div', { class: 'row key' }, input, h('button', { class: 'primary', onclick: connect, text: '连接' })),
      lastError ? h('p', { role: 'alert', text: lastError }) : h('small', { class: 'note', text: 'Key 存在这台电脑上，这个 App 的数据里；在微信读书里重新获取就会换掉旧的。' })))
  if (!current.key) input.focus()
}

function drawProblem(message, retry = () => load(true)) {
  root.replaceChildren(top(), h('p', { role: 'alert', text: message }),
    h('div', { class: 'row' }, h('button', { onclick: retry }, icon('refresh'), '再试一次'), h('button', { onclick: () => show({ name: 'setup' }) }, icon('settings'), '换 API Key')))
}

async function load(force = false) {
  try {
    const settings = await readSettings()
    if (!settings.key) return show({ name: 'setup' })
    if (view.name === 'book') {
      if (!view.notes || force) view.notes = await program('page_book', { bookId: view.bookId, title: view.title })
      drawBook(view.notes)
    } else if (view.name === 'search') {
      const asked = view
      if (!asked.groups || force) Object.assign(asked, await program('weread_search', { keyword: asked.keyword }), { loading: false, error: '' })
      if (view === asked) drawSearch()
    } else {
      if (!home || force) home = { ...(await program('page_home')), at: new Date().toISOString() }
      // Recommendations that were refused are asked for again with the page; ones that answered stay as they are.
      if (force && recs?.error && !recs.books?.length) recs = null
      drawHome()
    }
  } catch (error) {
    if (error.code === 'auth' || error.code === 'no_key') { lastError = error.message; return show({ name: 'setup' }) }
    drawProblem(error.message)
  }
}

function render() {
  if (view.name === 'home' && home) drawHome()
  else if (view.name === 'book' && view.notes) drawBook(view.notes)
  else if (view.name === 'search' && view.groups) drawSearch()
  else if (view.name === 'setup') readSettings().then(drawSetup, (error) => drawProblem(error.message, render))
  else load()
}

function show(next) {
  view = next
  if (next.name === 'loading') root.replaceChildren(h('small', { class: 'muted', text: '正在读取微信读书…' }))
  if (next.name === 'search') root.replaceChildren(top(), find(), h('small', { class: 'muted', text: `正在微信读书里找「${next.keyword}」…` }))
  render()
}

// The timed refresh redraws the page: not under someone typing in the search box.
const typing = () => document.activeElement?.matches?.('.find input') === true
setInterval(() => { if (!document.hidden && view.name === 'home' && !typing()) load(true) }, REFRESH_MS)
document.addEventListener('visibilitychange', () => { if (!document.hidden && view.name === 'home' && home && !typing() && Date.now() - Date.parse(home.at) > REFRESH_MS) load(true) })
root.replaceChildren(h('small', { class: 'muted', text: '正在读取微信读书…' }))
view = { name: 'home' }
load(true)

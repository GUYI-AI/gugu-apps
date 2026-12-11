// The App's page (app/app.js) on a DOM, with the host and the program faked: what it draws from page_home.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseHTML } from 'linkedom'

const html = await readFile(new URL('../app/index.html', import.meta.url), 'utf8')
let n = 0

const settle = () => new Promise((resolve) => setImmediate(resolve))
const picks = (count, from = 0) => Array.from({ length: count }, (_, i) => ({ bookId: `r${from + i}`, title: `推荐${from + i}`, author: '作者', category: '历史', reason: null, rating: 90.5, readers: 32000, readerLink: `https://weread.qq.com/web/reader/r${from + i}`, deepLink: null }))

/**
 * The page opened with a key set, page_home answering `home`. `program` answers its other calls by name (WeRead
 * recommends nothing unless it says otherwise); `calls`, `drafts` and `opened` record what the page asked of the host.
 */
async function openPage(home, program = {}, readData = async () => JSON.stringify({ key: 'wrk-fixture' })) {
  const { window, document } = parseHTML(html)
  const calls = [], drafts = [], opened = [], writes = []
  const answers = { page_home: () => home, weread_recommend: () => ({ books: [], next: null }), ...program }
  window.gugu = {
    getContext: async () => ({ locale: 'zh-CN', chat: { id: 'chat-1', kind: 'dm' } }),
    onContextChanged() {},
    readData,
    writeData: async (...entry) => { writes.push(entry) },
    callProgram: async (name, args) => {
      calls.push([name, args])
      assert.ok(answers[name], `the page called ${name}`)
      return { structuredContent: await answers[name](args) }
    },
    dispatch: async (text) => { drafts.push(text) },
    openBrowserTab: async (url) => { opened.push(url) },
  }
  // The page refreshes itself on a timer; a test reads one draw.
  Object.assign(globalThis, { window, document, setInterval: () => 0 })
  await import(`../app/app.js?page=${++n}`)
  await settle()
  await settle()
  const root = document.getElementById('root')
  const click = async (label) => {
    const button = [...root.querySelectorAll('button')].find((b) => b.textContent.includes(label) || b.getAttribute('aria-label') === label)
    assert.ok(button, `no button ${label} in: ${root.textContent}`)
    button.dispatchEvent(new window.Event('click', { bubbles: true }))
    await settle()
  }
  const search = async (keyword) => {
    const input = root.querySelector('.find input')
    input.value = keyword
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
    root.querySelector('.find').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
    await settle()
  }
  return Object.assign(root, { calls, drafts, opened, writes, click, search })
}

const book = (bookId, title) => ({ bookId, title, author: '作者', progress: 12, chapter: { title: '第一章' }, readingSeconds: 600 })

test('one book being read and no highlights: nothing is drawn for the empty parts', async () => {
  const root = await openPage({ connected: true, reading: [book('b1', '置身事内')], recent: [] })
  assert.ok(root.textContent.includes('《置身事内》'), root.textContent)
  assert.ok(root.textContent.includes('还没有划线'), root.textContent)
  assert.ok(!root.textContent.includes('也在读'), root.textContent)
  assert.ok(!root.textContent.includes('null'), root.textContent)
  // Every child is an element the page made: an empty part passed to the DOM becomes a text node saying "null".
  assert.deepEqual([...root.childNodes].filter((node) => node.nodeType !== 1).map((node) => node.textContent), [])
})

test('other books being read are listed under 「也在读」', async () => {
  const root = await openPage({ connected: true, reading: [book('b1', '置身事内'), book('b2', '万历十五年')], recent: [] })
  assert.ok(root.textContent.includes('也在读'), root.textContent)
  assert.ok(root.textContent.includes('《万历十五年》'), root.textContent)
  assert.ok(!root.textContent.includes('null'), root.textContent)
})

test('an empty shelf: the page says so and shows what WeRead recommends, six at a time, another batch on request', async () => {
  const root = await openPage({ connected: true, reading: [], recent: [] }, {
    weread_recommend: ({ after } = {}) => (after ? { books: picks(2, 12), next: null } : { books: picks(12), next: { after: 12 } }),
  })
  assert.ok(root.textContent.includes('书架上还没有在读的书'), root.textContent)
  assert.ok(!root.textContent.includes('刚划的线'), root.textContent)
  assert.ok(root.querySelector('.find input'), 'the search box')
  assert.equal(root.querySelectorAll('.books > li').length, 6)
  assert.ok(root.textContent.includes('《推荐0》') && root.textContent.includes('推荐值 90.5% · 3.2 万人在读'), root.textContent)
  await root.click('换一批')
  assert.deepEqual(root.calls.at(-1), ['weread_recommend', { after: 12 }])
  assert.deepEqual([...root.querySelectorAll('.books strong')].map((el) => el.textContent), ['《推荐12》', '《推荐13》'])
  assert.deepEqual([...root.childNodes].filter((node) => node.nodeType !== 1).map((node) => node.textContent), [])
})

test('with a book being read the recommendations are two rows at the bottom; a refusal is said, the rest of the page stands', async () => {
  const withPicks = await openPage({ connected: true, reading: [book('b1', '置身事内')], recent: [] }, { weread_recommend: () => ({ books: picks(12), next: { after: 12 } }) })
  assert.ok(withPicks.textContent.includes('刚划的线'), withPicks.textContent)
  assert.equal(withPicks.querySelectorAll('.books > li').length, 2)
  const refused = await openPage({ connected: true, reading: [book('b1', '置身事内')], recent: [] }, { weread_recommend: () => { throw new Error('微信读书：服务繁忙（-1）') } })
  assert.ok(refused.textContent.includes('《置身事内》') && refused.textContent.includes('没取到推荐：微信读书：服务繁忙（-1）'), refused.textContent)
})

test('a search shows what WeRead found, more on request; a book can be talked about or opened; back returns to the shelf', async () => {
  const found = (titles, next) => ({ keyword: '三体', groups: [{ title: '电子书', books: titles.map((title, i) => ({ ...picks(1)[0], bookId: `s${title}`, title, soldout: i === 1 && title === '读懂三体' ? true : undefined, readerLink: `https://weread.qq.com/web/reader/s${i}` })) }], next })
  const root = await openPage({ connected: true, reading: [book('b1', '置身事内')], recent: [] }, {
    weread_search: ({ after }) => (after ? found(['三体 3'], null) : found(['三体', '三体 2'], 2)),
  })
  await root.search('三体')
  assert.deepEqual(root.calls.at(-1), ['weread_search', { keyword: '三体' }])
  assert.ok(root.textContent.includes('为你找到这些和「三体」有关的书'), root.textContent)
  assert.ok(!root.textContent.includes('共') && !root.textContent.includes('正在读'), root.textContent)
  assert.equal(root.querySelector('.find input').getAttribute('value'), '三体')
  await root.click('再看一些')
  assert.deepEqual(root.calls.at(-1), ['weread_search', { keyword: '三体', after: 2 }])
  assert.deepEqual([...root.querySelectorAll('.books strong')].map((el) => el.textContent), ['《三体》', '《三体 2》', '《三体 3》'])
  assert.ok(!root.textContent.includes('再看一些'), 'no more pages')
  await root.click('聊聊这本')
  assert.equal(root.drafts.length, 1)
  assert.ok(root.drafts[0].includes('bookId s三体') && root.drafts[0].includes('《三体》'), root.drafts[0])
  await root.click('在微信读书打开')
  assert.deepEqual(root.opened, ['https://weread.qq.com/web/reader/s0'])
  await root.click('返回')
  assert.ok(root.textContent.includes('正在读') && root.textContent.includes('《置身事内》'), root.textContent)
})

test('a search that finds nothing says so, with the keyword', async () => {
  const root = await openPage({ connected: true, reading: [], recent: [] }, { weread_search: () => ({ keyword: 'zzz', groups: [], next: null }) })
  await root.search('zzz')
  assert.ok(root.textContent.includes('没有找到和「zzz」有关的书'), root.textContent)
})

test('an empty shelf WeRead recommends nothing for: the page says so and points at the search', async () => {
  const root = await openPage({ connected: true, reading: [], recent: [] })
  assert.ok(root.textContent.includes('微信读书现在没有给出推荐'), root.textContent)
  assert.ok(root.querySelector('.find input'), 'the search box')
})

test('a book with a cover shows it once the program has fetched it; one that cannot be fetched stays the titled tile', async () => {
  const withCover = (bookId, title, cover) => ({ ...book(bookId, title), cover })
  const warned = []
  const warn = console.warn
  console.warn = (line) => warned.push(line)
  const root = await openPage({ connected: true, reading: [withCover('b1', '置身事内', 'https://covers.example/1.jpg'), withCover('b2', '万历十五年', 'https://covers.example/gone.jpg')], recent: [] }, {
    page_cover: ({ url }) => { if (url.endsWith('gone.jpg')) throw new Error('没取到封面（HTTP 404）'); return { data: 'data:image/png;base64,AAAA' } },
  })
  console.warn = warn
  const tiles = [...root.querySelectorAll('.cover')]
  assert.deepEqual(tiles.map((tile) => tile.querySelector('img')?.getAttribute('src') ?? null), ['data:image/png;base64,AAAA', null])
  assert.deepEqual(tiles.map((tile) => tile.textContent), ['置身事内', '万历十五'])
  assert.equal(warned.length, 1)
  assert.match(warned[0], /gone\.jpg: 没取到封面/)
})


test('a failed settings read is an error with a retry, not an invitation to enter a new key', async () => {
  let restored = false
  const root = await openPage({ connected: true, reading: [book('fixture-book', '本地夹具')], recent: [] }, {}, async () => {
    if (!restored) throw new Error('synthetic read failure')
    return JSON.stringify({ key: 'wrk-fixture' })
  })
  assert.equal(root.querySelector('[role="alert"]')?.textContent, '没能读取微信读书设置，请重试。')
  assert.equal(root.querySelector('input[type="password"]'), null)
  assert.deepEqual(root.calls, [])
  assert.deepEqual(root.writes, [])
  restored = true
  await root.click('再试一次')
  assert.ok(root.textContent.includes('《本地夹具》'))
  assert.equal(root.querySelector('[role="alert"]'), null)
})

test('malformed settings do not expose the original key-shaped data or look like first-time setup', async () => {
  const damaged = '{"key":"wrk-fixture-do-not-echo", invalid }'
  const root = await openPage(null, {}, async () => damaged)
  assert.equal(root.querySelector('[role="alert"]')?.textContent, '没能读取微信读书设置，请重试。')
  assert.ok(!root.textContent.includes('wrk-fixture-do-not-echo'))
  assert.equal(root.querySelector('input[type="password"]'), null)
  assert.deepEqual(root.calls, [])
})

test('absent settings and an empty settings object are still normal first-time setup', async () => {
  for (const value of [null, '{}']) {
    const root = await openPage(null, {}, async () => value)
    assert.ok(root.querySelector('input[type="password"]'))
    assert.equal(root.querySelector('[role="alert"]'), null)
    assert.deepEqual(root.calls, [])
  }
})

test('a settings read failure at Connect keeps the typed key and does not overwrite the file', async () => {
  let unreadable = false
  const root = await openPage({ connected: true, reading: [], recent: [] }, { page_status: () => ({ connected: true }) }, async () => {
    if (unreadable) throw new Error('synthetic read failure after opening setup')
    return null
  })
  root.querySelector('input[type="password"]').value = 'wrk-fixture-typed'
  unreadable = true
  await root.click('连接')
  assert.deepEqual(root.writes, [])
  assert.deepEqual(root.calls, [])
  assert.equal(root.querySelector('[role="alert"]')?.textContent, '没能读取微信读书设置，请重试。')
  assert.equal(root.querySelector('input[type="password"]')?.value, 'wrk-fixture-typed')
})

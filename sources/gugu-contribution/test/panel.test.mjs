import assert from 'node:assert/strict'
import { test } from 'node:test'
import { itemsOf } from '../app/core.js'

const CACHE = 'gugu-contribution:v3'
const row = (id, login, account, points) => ({
  id, number: id, html_url: `https://github.com/example/fixture/pull/${id}`,
  repository_url: 'https://api.github.com/repos/example/fixture',
  title: login, user: { login }, labels: [{ name: `score:${points}` }],
  body: account ? `GuguAccount: ${account}` : '',
  created_at: '2026-10-01T00:00:00Z',
})
const oldRows = [row(1, 'saved-first', 101, 5), row(2, 'saved-second', 102, 4)]
const fresh = row(101, 'new-first', 201, 4)
const pageOne = [fresh, ...Array.from({ length: 99 }, (_, i) => row(i + 102, 'unscored', null, 0))]
const pageTwo = [fresh, row(201, 'new-winner', 202, 5)] // GitHub can repeat a PR across pages.
const page = (items, total, incomplete = false) => Response.json({ items, total_count: total, incomplete_results: incomplete })

// Only the DOM methods the real panel needs in these focused board scenarios.
class Element {
  #listeners = new Map()
  #attrs = new Map()
  children = []
  hidden = true
  classList = { toggle() {} }
  constructor(tag) { this.tag = tag }
  append(...children) { this.children.push(...children) }
  replaceChildren(...children) { this.children = children }
  set textContent(value) { this.replaceChildren(value) }
  get textContent() { return this.children.map(child => child instanceof Element ? child.textContent : child).join('') }
  setAttribute(key, value) { this.#attrs.set(key, value) }
  getAttribute(key) { return this.#attrs.get(key) }
  addEventListener(key, fn) { this.#listeners.set(key, fn) }
  click() { return this.#listeners.get('click')() }
  querySelectorAll() { return [] }
  contains() { return false }
}

async function open(t, previous, initialResponse) {
  const nodes = Object.fromEntries(['who', 'refresh', 'err', 'view', 'stamp', 'tabs', 'app'].map(id => [id, new Element(id)]))
  const storage = new Map([['gugu-contribution:tab', 'board']])
  if (previous) storage.set(CACHE, JSON.stringify(previous))
  const globals = {
    document: { getElementById: id => nodes[id], createElement: tag => new Element(tag), querySelectorAll: () => [], documentElement: {} },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    window: {
      gugu: { onContextChanged() {}, getContext: async () => ({ locale: 'zh-CN', operator: { kind: 'person', guguNumber: 500 } }) },
      addEventListener() {},
    },
  }
  for (const [key, value] of Object.entries(globals)) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => prior ? Object.defineProperty(globalThis, key, prior) : delete globalThis[key])
  }
  let now = 1_800_000_000_000
  t.mock.method(Date, 'now', () => now)
  const requested = []
  let reply = (number) => { assert.equal(number, 1); return page(oldRows, 2) }
  t.mock.method(globalThis, 'fetch', async (address) => {
    const url = new URL(address)
    assert.equal(url.origin + url.pathname, 'https://api.github.com/search/issues')
    const n = Number(url.searchParams.get('page'))
    requested.push(n)
    return reply(n)
  })
  const read = () => ({
    board: nodes.view.children.find(child => child.tag === 'ul')?.children.map(li =>
      [li.children[0].textContent, li.children[1].children[0].textContent, li.children[2].children[0].textContent]) ?? [],
    alert: nodes.err.textContent, alertHidden: nodes.err.hidden,
    cache: storage.get(CACHE),
  })
  async function paginate(start, secondResponse) {
    const secondAsked = Promise.withResolvers()
    const secondResponseGate = Promise.withResolvers()
    reply = (n) => {
      if (n === 1) return page(pageOne, 101)
      assert.equal(n, 2)
      secondAsked.resolve()
      return secondResponseGate.promise
    }
    const refresh = start()
    // If dispatch exits without a second request, fail instead of waiting indefinitely.
    await Promise.race([secondAsked.promise, refresh.then(() => assert.fail('page two was not requested'))])
    const pending = read()
    secondResponseGate.resolve(secondResponse)
    await refresh
    assert.deepEqual(requested, [1, 2])
    return { pending, final: read() }
  }
  const start = () => import(`../app/panel.js?case=${encodeURIComponent(t.name)}`)
  const initial = initialResponse ? await paginate(start, initialResponse) : (await start(), null)
  assert.deepEqual(requested, initial ? [1, 2] : previous ? [] : [1])
  requested.length = 0
  now += 61_000
  return { read, initial, refresh: response => paginate(() => nodes.refresh.click(), response) }
}

const oldBoard = [['1', 'saved-first', '5'], ['2', 'saved-second', '4']]
const pageOneBoard = [['1', 'new-first', '4']]
const fullCache = { at: 1_799_999_999_000, items: itemsOf(oldRows), partial: false }
const legacyCache = { at: fullCache.at, items: fullCache.items }
const partialCache = { ...fullCache, partial: true }
const unavailable = () => new Response('', { status: 503 })

for (const [source, previous] of [['legacy complete cache', legacyCache], ['previous complete read', null]]) {
  test(`${source} stays while refreshing and retains ranks on a page two 503`, async t => {
    const app = await open(t, previous)
    const before = app.read()
    const { pending, final } = await app.refresh(unavailable())
    assert.deepEqual(before.board, oldBoard)
    assert.equal(final.alertHidden, false)
    assert.match(final.alert, /HTTP 503/)
    assert.equal(final.cache, before.cache)
    assert.deepEqual({ pending: pending.board, failed: final.board }, { pending: oldBoard, failed: oldBoard })
  })
}

test('a complete refresh replaces the previous complete board only after the final page', async t => {
  const app = await open(t, fullCache)
  const { pending, final } = await app.refresh(page(pageTwo, 101))
  assert.deepEqual(final.board, [['1', 'new-winner', '5'], ['2', 'new-first', '4']])
  assert.equal(final.alertHidden, true)
  assert.equal(JSON.parse(final.cache).partial, false)
  assert.deepEqual(pending.board, oldBoard)
})

test('an HTTP success marked incomplete does not replace the complete board or cache', async t => {
  const app = await open(t, fullCache)
  const before = app.read()
  const { pending, final } = await app.refresh(page(pageTwo, 101, true))
  assert.deepEqual({ pending: pending.board, finished: final.board, cache: final.cache },
    { pending: oldBoard, finished: oldBoard, cache: before.cache })
})

test('a first read without data still shows its first page before page two, then keeps it on failure', async t => {
  const { initial: { pending, final } } = await open(t, null, unavailable())
  assert.deepEqual(pending.board, pageOneBoard)
  assert.deepEqual(final.board, pageOneBoard)
  assert.match(final.alert, /HTTP 503/)
  assert.equal(final.cache, undefined)
})

test('an existing partial board still updates by page and preserves the original cache on failure', async t => {
  const app = await open(t, partialCache)
  const before = app.read()
  const { pending, final } = await app.refresh(unavailable())
  assert.deepEqual(pending.board, pageOneBoard)
  assert.deepEqual(final.board, pageOneBoard)
  assert.match(final.alert, /HTTP 503/)
  assert.equal(final.cache, before.cache)
})

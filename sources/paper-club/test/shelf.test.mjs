import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

function element(tagName) {
  return {
    tagName, children: [], dataset: {}, attributes: new Map(), value: '',
    setAttribute(key, value) { this.attributes.set(key, value) },
    append(...children) { this.children.push(...children) },
    replaceChildren(...children) { this.children = children },
  }
}

async function loadShelf(t, scenario) {
  const htmlUrl = new URL('../app/shelf.html', import.meta.url)
  const html = await readFile(htmlUrl, 'utf8')
  const ids = new Map([...html.matchAll(/<([\w-]+)[^>]*\bid="([^"]+)"/g)].map((m) => [m[2], element(m[1])]))
  const entry = new URL(html.match(/<script type="module" src="([^"]+)"/)[1], htmlUrl)
  assert.equal(entry.pathname.endsWith('/shelf.js'), true)

  const define = (key, value) => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key])
  }
  define('document', {
    getElementById: (id) => ids.get(id),
    createElement: (tag) => element(tag),
  })
  entry.search = scenario
  return { ids, entry, define }
}

test('shelf entry shows papers before the slow notes bridge and fills in counts afterwards', async (t) => {
  const { ids, entry, define } = await loadShelf(t, 'slow-notes')
  const papers = ids.get('papers')
  const url = { href: '' }
  const trace = []
  const errors = []
  const opened = []
  const delay = { list: 25, notes: 700 }
  let virtual = 0
  let first
  let enriched
  let onNoteChange
  const originalReplace = papers.replaceChildren.bind(papers)
  papers.replaceChildren = (...nodes) => {
    originalReplace(...nodes)
    if (nodes.length > 0) first ??= { virtual, wall: performance.now() - started }
    if (nodes[0]?.children[0].children[1].textContent.includes('highlight')) enriched ??= { virtual, wall: performance.now() - started }
    trace.push(['draw', virtual])
  }

  define('location', url)
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected network request') })
  const pdf = { id: 'pdf-1', name: 'Paper One.pdf', updatedAt: '2026-12-10' }
  const notes = Array.from({ length: 41 }, (_, i) => ({ id: String(i), name: `note-${i}.paper.json`, updatedAt: '2026-12-10' }))
  const highlights = { one: {} }
  const list = Promise.withResolvers()
  const loadedNotes = Promise.withResolvers()
  const onOpen = Promise.withResolvers()
  const onList = Promise.withResolvers()
  define('gugu', {
    getContext: async () => ({ locale: 'en', chat: { id: 'fixture-group' } }),
    onContextChanged() {},
    reportError: (e) => errors.push(e),
    files: {
      onChanged() {},
      list: () => { onList.resolve(); return list.promise },
      open: (file) => {
        opened.push(file.id)
        trace.push(['open', virtual])
        onOpen.resolve()
        return loadedNotes.promise.then(() => {
          if (file.id === '1') throw new Error('synthetic unreadable notes')
          return {
            data: { pdf: file.id === '0' ? pdf.id : 'other', highlights },
            close() {},
            onChange: (cb) => { if (file.id === '0') onNoteChange = cb },
            presence: { self: { userId: 'fixture-reader' }, others: [], onChange() {} },
          }
        })
      },
    },
  })
  const started = performance.now()
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
  await import(entry)
  await onList.promise
  await wait(delay.list)
  virtual = delay.list
  list.resolve([pdf, ...notes])
  await onOpen.promise
  const earlyTitle = papers.children[0]?.children[0].children[0].textContent
  const earlyDetails = papers.children[0]?.children[0].children[1].textContent
  papers.children[0]?.onkeydown({ key: 'Enter', preventDefault() {} })
  const earlyReader = url.href
  await wait(delay.notes)
  virtual += delay.notes
  loadedNotes.resolve()
  await new Promise(setImmediate)
  assert.ok(first)
  assert.ok(enriched)
  t.diagnostic(`first-row logical=${first.virtual}ms wall=${first.wall.toFixed(2)}ms; note-count logical=${enriched.virtual}ms wall=${enriched.wall.toFixed(2)}ms`)
  assert.equal(first.virtual, delay.list, 'first PDF row must not await notes')
  assert.equal(earlyTitle, 'Paper One')
  assert.equal(earlyDetails, '')
  assert.match(earlyReader, /^reader\.html\?file=pdf-1&/)
  assert.deepEqual(trace.slice(0, 2), [['draw', delay.list], ['open', delay.list]])
  assert.equal(enriched.virtual, delay.list + delay.notes)
  assert.equal(opened.length, 40)
  assert.deepEqual(errors, ['note-1.paper.json: synthetic unreadable notes'])
  highlights.two = {}
  onNoteChange()
  assert.match(papers.children[0].children[0].children[1].textContent, /^2 highlights$/)
  assert.equal(opened.length, 40)
  assert.equal(globalThis.fetch.mock.callCount(), 0)
})

test('a new working folder can open before old notes return, without attaching their data', async (t) => {
  const { ids, entry, define } = await loadShelf(t, 'folder-switch')
  const papers = ids.get('papers')
  const oldNotes = Promise.withResolvers()
  const rootOpen = Promise.withResolvers()
  const listRequests = []
  let closed = false
  const rootPdf = { id: 'a', name: 'Parent.pdf' }
  const subPdf = { id: 'b', name: 'Child.pdf' }
  const item = { id: 'note', name: 'Parent.paper.json' }
  define('gugu', {
    getContext: async () => ({ locale: 'en', workspace: { id: 'fixture-workspace' } }),
    onContextChanged() {},
    reportError: (error) => assert.fail(error),
    files: {
      onChanged() {},
      list: async ({ folder }) => {
        listRequests.push(folder)
        return folder ? [subPdf] : [{ type: 'folder', name: 'sub', path: 'sub' }, rootPdf, item]
      },
      open: () => { rootOpen.resolve(); return oldNotes.promise },
    },
  })
  await import(entry)
  await rootOpen.promise
  papers.children[0].onclick()
  await new Promise(setImmediate)
  assert.deepEqual(listRequests, ['', 'sub'])
  const title = () => papers.children[1].children[0].children[0].textContent
  assert.equal(title(), 'Child')

  oldNotes.resolve({
    data: { pdf: subPdf.id, meta: { title: 'Wrong folder' } },
    close: () => { closed = true },
    onChange: () => assert.fail('a discarded handle must not subscribe'),
  })
  await new Promise(setImmediate)
  assert.equal(closed, true)
  assert.equal(title(), 'Child')
})

for (const [locale, message] of [['zh-CN', '笔记没读到'], ['en', 'Could not load notes']]) {
  test(`only the failed note’s paper shows a subtitle in ${locale}, and recovery clears it`, async (t) => {
    const { ids, entry, define } = await loadShelf(t, `unreadable-${locale}`)
    const paper = (id, name, chat, path = name) => ({ id, name, chat, path, chatName: chat, updatedAt: '2026-12-10' })
    const pdfs = [
      paper('a', 'Shared.pdf', 'Group A', 'reports/Shared.pdf'),
      paper('b', 'Shared.pdf', 'Group B', 'reports/Shared.pdf'),
      paper('c', 'Shared.pdf', 'Group A', 'archive/Shared.pdf'),
      paper('d', 'No notes.pdf', 'Group A'),
    ]
    const notes = [
      paper('note-a', 'Shared · 笔记.paper.json', 'Group A', 'reports/Shared · 笔记.paper.json'),
      paper('note-b', 'Shared · 笔记.paper.json', 'Group B', 'reports/Shared · 笔记.paper.json'),
      paper('orphan', 'Orphan · 笔记.paper.json', 'Group A'),
    ]
    const opened = Promise.withResolvers()
    const unreadable = Promise.withResolvers()
    const errors = []
    let contextChange
    let recovered = false
    let searchFailure = false
    const handle = (pdf, title) => ({
      data: { pdf, meta: { title, year: 2026 } },
      close() {},
      onChange() {},
      presence: { self: { userId: 'fixture-reader' }, others: [], onChange() {} },
    })
    define('gugu', {
      getContext: async () => ({ locale }),
      onContextChanged: (cb) => { contextChange = cb },
      reportError: (message) => errors.push(message),
      files: {
        search: async ({ suffixes }) => {
          if (searchFailure) throw new Error('synthetic list failure')
          return suffixes[0] === '.pdf' ? pdfs : notes
        },
        open: async (file) => {
          if (file.id === 'note-b') return handle('b', 'Healthy notes')
          if (file.id === 'orphan') throw new Error('synthetic orphan failure')
          if (recovered) return handle('a', 'Recovered notes')
          opened.resolve()
          return unreadable.promise
        },
      },
    })
    const subtitles = () => ids.get('papers').children.map((row) => row.children[0].children[1].textContent)

    await import(entry)
    await opened.promise
    assert.deepEqual(subtitles(), ['Group A', 'Group B', 'Group A', 'Group A'], 'pending is not unreadable')
    unreadable.reject(new Error('synthetic note failure'))
    await new Promise(setImmediate)
    assert.deepEqual(subtitles(), [`${message} · Group A`, '2026 · Group B', 'Group A', 'Group A'])
    assert.deepEqual(errors.sort(), ['Orphan · 笔记.paper.json: synthetic orphan failure', 'Shared · 笔记.paper.json: synthetic note failure'])
    assert.ok(ids.get('papers').children.every((row) => row.children.length === 1), 'no new row control')

    recovered = true
    contextChange({ layout: { visible: true } })
    await new Promise(setImmediate)
    assert.deepEqual(subtitles(), ['2026 · Group A', '2026 · Group B', 'Group A', 'Group A'])

    searchFailure = true
    contextChange({ layout: { visible: true } })
    await new Promise(setImmediate)
    assert.deepEqual(subtitles(), ['2026 · Group A', '2026 · Group B', 'Group A', 'Group A'])
    assert.equal(ids.get('banner').dataset.kind, 'error')
    assert.match(ids.get('banner').textContent, /synthetic list failure/)
  })
}

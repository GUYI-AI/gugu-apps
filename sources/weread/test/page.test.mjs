// The App's page (app/app.js) on a DOM, with the host and the program faked: what it draws from page_home.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parseHTML } from 'linkedom'

const html = await readFile(new URL('../app/index.html', import.meta.url), 'utf8')
let n = 0

/** The page opened with a key set, page_home answering `home`. */
async function openPage(home) {
  const { window, document } = parseHTML(html)
  window.gugu = {
    getContext: async () => ({ locale: 'zh-CN', chat: null }),
    onContextChanged() {},
    readData: async () => JSON.stringify({ key: 'wrk-fixture' }),
    callProgram: async (name) => {
      assert.equal(name, 'page_home')
      return { structuredContent: home }
    },
  }
  // The page refreshes itself on a timer; a test reads one draw.
  Object.assign(globalThis, { window, document, setInterval: () => 0 })
  await import(`../app/app.js?page=${++n}`)
  await new Promise((resolve) => setImmediate(resolve))
  return document.getElementById('root')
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

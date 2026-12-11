import assert from 'node:assert/strict'
import { Worker as NodeWorker } from 'node:worker_threads'
import { test } from 'node:test'
import { Lens } from '../app/lib/lens.js'

// A real Node worker thread running the app's actual browser Worker module and vendored SQLite engine.
// Only the Worker/DOM host adapters and local chat file are synthetic.
const boot = new URL('data:text/javascript,' + encodeURIComponent(`
  import { parentPort, workerData } from 'node:worker_threads'
  // Give the vendored SQLite engine the browser Worker environment, not a Node application.
  globalThis.process = undefined
  globalThis.WorkerGlobalScope = class {}
  globalThis.self = { location: new URL(workerData), postMessage: (data) => parentPort.postMessage(data) }
  await import(workerData)
  parentPort.on('message', (data) => self.onmessage({ data }))
`))
class Element {
  children = []
  attrs = {}
  textContent = ''
  setAttribute(key, value) { this.attrs[key] = value }
  addEventListener() {}
  append(...kids) { this.children.push(...kids) }
  replaceChildren(...kids) { this.children = kids }
}
let cardId = 0

function fixture(t, { holdQueryReply = false } = {}) {
  const querySent = Promise.withResolvers()
  const workers = []
  const root = new Element()
  const previous = { Worker: globalThis.Worker, gugu: globalThis.gugu, ResizeObserver: globalThis.ResizeObserver, document: globalThis.document }
  globalThis.document = { body: root, createElement: () => new Element() }
  globalThis.ResizeObserver = class { observe() {} }
  globalThis.Worker = class {
    stops = 0
    constructor(url) {
      this.raw = new NodeWorker(boot, { workerData: url.href })
      this.raw.on('message', (data) => {
        if (holdQueryReply && data.id === this.queryId) return
        this.onmessage?.({ data })
      })
      this.raw.on('error', (error) => this.onerror?.(error))
      workers.push(this)
    }
    postMessage(message, transfer) {
      if (message.op === 'query') {
        this.queryId = message.id
        querySent.resolve()
      }
      this.raw.postMessage(message, transfer)
    }
    terminate() { this.stops++; this.stopped = this.raw.terminate() }
  }
  t.after(async () => {
    await Promise.all(workers.map((w) => w.stopped ?? w.raw.terminate()))
    Object.assign(globalThis, previous)
  })
  const counts = () => ({ created: workers.length, stopped: workers.reduce((n, w) => n + w.stops, 0) })
  async function mount(name, sql, text = 'price\n7\n') {
    globalThis.gugu = {
      getContext: async () => ({ chat: { id: 'fixture' }, locale: 'en', widget: { data: { file: 'fixture', sql } } }),
      files: { open: async () => ({ entry: { name }, text, close() {} }) },
      ready() {},
    }
    await import(`../app/card.js?fixture=${++cardId}`)
    return root.children[0]
  }
  return { counts, mount, workers, querySent: querySent.promise }
}

for (const [scenario, file, sql, expected, detail] of [
  ['success', 'report.csv', 'SELECT * FROM t', 'card-view'],
  ['query rejection', 'report.csv', 'SELECT nonexistent FROM t', 'notice'],
  ['load rejection', 'report.sqlite', 'SELECT 1', 'notice'],
]) {
  test(`the card closes its worker once on ${scenario}`, async (t) => {
    const { counts, mount } = fixture(t)
    const card = await mount(file, sql)
    assert.equal(card.attrs.class, expected, card.textContent)
    if (expected === 'notice') assert.equal(card.attrs.role, 'alert')
    assert.deepEqual(counts(), { created: 1, stopped: 1 })
  })
}

test('a failed card releases only its worker, not a concurrently live reusable Lens', async (t) => {
  const { mount, workers } = fixture(t)
  const shared = new Lens()
  await shared.load('shared.csv', 'price\n7\n')
  const otherQuery = shared.query('SELECT * FROM t')
  await mount('report.csv', 'SELECT nonexistent FROM t')
  assert.deepEqual((await otherQuery).rows, [[7]])
  assert.deepEqual(workers.map((w) => w.stops), [0, 1])
  assert.deepEqual((await shared.query('SELECT * FROM t')).rows, [[7]])
  shared.close()
  assert.deepEqual(workers.map((w) => w.stops), [1, 1])
})

test('a worker stopped by the existing query deadline is not terminated twice', async (t) => {
  const { counts, mount, querySent } = fixture(t, { holdQueryReply: true })
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const drawing = mount('report.csv', 'SELECT * FROM t')
  await querySent
  t.mock.timers.tick(20_000)
  const card = await drawing
  assert.equal(card.attrs.role, 'alert')
  assert.match(card.textContent, /the query ran longer than 20 s/)
  assert.deepEqual(counts(), { created: 1, stopped: 1 })
})

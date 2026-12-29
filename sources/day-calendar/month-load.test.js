import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { parseHTML } from 'linkedom'

const manifest = JSON.parse(await readFile(new URL('./manifest.json', import.meta.url), 'utf8'))
const entry = new URL(manifest.entry, import.meta.url)
const html = await readFile(entry, 'utf8')
const script = await readFile(new URL(html.match(/<script\s+src="([^"]+)"/)[1], entry), 'utf8')
const flush = () => new Promise(setImmediate)
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const event = (id) => ({ id, title: id, kind: 'memory', time: '09:00', end: '10:00' })
const December = { '2026-12-01': [event('December entry')] }
const November = { '2026-11-30': [event('November entry')] }
class FixedDate extends Date {
  constructor(...args) { super(...args.length ? args : ['2026-12-01T12:00:00Z']) }
  static now() { return new FixedDate().valueOf() }
}

async function mount(width = 1140) {
  const { document, window: domWindow } = parseHTML(html)
  const requests = []
  const intervals = new Map()
  const app = document.getElementById('app')
  const renders = []
  const replace = app.replaceChildren.bind(app)
  const started = performance.now()
  let clock = 0
  app.replaceChildren = (...nodes) => {
    replace(...nodes)
    const scroller = document.getElementById('scroller')
    if (scroller) Object.defineProperty(scroller, 'clientHeight', { value: 300 })
    renders.push({ clock, elapsed: performance.now() - started,
      ids: [...document.querySelectorAll('.ev[data-id]')].map(x => x.dataset.id) })
  }
  runInNewContext(script, {
    document, Date: FixedDate,
    setInterval: (cb, ms) => intervals.set(ms, cb),
    window: { innerWidth: width, addEventListener() {}, gugu: {
      getContext: async () => ({ locale: 'en', layout: { visible: true } }),
      onContextChanged() {},
      callProgram: (name, { month }) => {
        assert.equal(name, 'month')
        const pending = Promise.withResolvers()
        requests.push({ month, ...pending })
        return pending.promise
      },
    } },
  }, { filename: 'day-calendar/main.js' })
  const pending = (month, idx) => requests.filter(r => r.month === month)[idx]
  await flush()
  assert.deepEqual(requests.map(r => r.month), ['2026-11', '2026-12'])
  return { document, domWindow, requests, intervals, renders,
    visible: id => document.querySelector(`[data-id="${id}"]`),
    message: () => document.querySelector('gugu-empty strong')?.textContent,
    error: () => document.getElementById('err')?.textContent,
    async deliver(month, days, { idx = 0, ms = 0, error } = {}) {
      if (ms) await sleep(ms)
      clock += ms
      const r = pending(month, idx)
      assert.ok(r, `asked for ${month} #${idx}`)
      if (error) r.reject(new Error(error))
      else r.resolve({ content: [{ text: JSON.stringify({ version: 2, days }) }] })
      await flush()
    },
  }
}

for (const width of [1140, 390]) test(`first visible month is not blocked at width ${width}`, async (t) => {
  const f = await mount(width)
  await f.deliver('2026-12', December, { ms: 25 })
  const early = !!f.visible('December entry')
  let checkedScroll = false
  const scroller = f.document.getElementById('scroller')
  if (scroller) {
    scroller.scrollTop = 137
    scroller.dispatchEvent(new f.domWindow.Event('scroll'))
    checkedScroll = true
  }
  await f.deliver('2026-11', November, { ms: 700 })
  const first = f.renders.find(x => x.ids.includes('December entry'))
  t.diagnostic(`first visible data: scheduled=${first?.clock}ms wall=${first?.elapsed.toFixed(2)}ms`)
  assert.ok(early, 'current month should draw before the neighboring month completes')
  assert.equal(first.clock, 25)
  if (checkedScroll) assert.equal(f.document.getElementById('scroller').scrollTop, 137)
  assert.equal(!!f.visible('November entry'), width >= 720)
})

test('a failed month is reported immediately and does not hide a successful month', async () => {
  const f = await mount()
  await f.deliver('2026-11', {}, { error: 'synthetic November offline' })
  const earlyError = f.error()
  assert.notEqual(f.message(), 'Nothing recorded this week')
  await f.deliver('2026-12', December)
  assert.match(earlyError, /synthetic November offline/)
  assert.ok(f.visible('December entry'))
  assert.match(f.error(), /synthetic November offline/)
})

test('empty is only stated after both responses; identical poll does not redraw', async () => {
  const f = await mount()
  assert.notEqual(f.message(), 'Nothing recorded this week')
  await f.deliver('2026-12', {})
  assert.notEqual(f.message(), 'Nothing recorded this week')
  await f.deliver('2026-11', {})
  assert.equal(f.message(), 'Nothing recorded this week')
  const count = f.renders.length
  void f.intervals.get(3000)()
  await flush()
  await f.deliver('2026-12', {}, { idx: 1 })
  await f.deliver('2026-11', {}, { idx: 1 })
  assert.equal(f.renders.length, count)
})

test('new view ignores late results from the previous scope, and its own completed month can be replaced', async () => {
  const f = await mount()
  await f.deliver('2026-12', December)
  f.document.querySelector('button[aria-label="Next week"]')?.click()
  await flush()
  assert.deepEqual(f.requests.map(r => r.month), ['2026-11', '2026-12', '2026-12'])
  const fresh = { '2026-12-08': [event('Fresh week')] }
  await f.deliver('2026-12', fresh, { idx: 1 })
  await f.deliver('2026-11', November)
  assert.ok(f.visible('Fresh week'))
  assert.equal(f.visible('November entry'), null)
  void f.intervals.get(3000)()
  await f.deliver('2026-12', {}, { idx: 2 })
  assert.equal(f.visible('Fresh week'), null)
  assert.equal(f.message(), 'Nothing recorded this week')
})

test('a failed read hides an old empty claim and recovery restores it', async () => {
  const f = await mount()
  await f.deliver('2026-12', {})
  await f.deliver('2026-11', {})
  assert.equal(f.message(), 'Nothing recorded this week')
  void f.intervals.get(3000)()
  await f.deliver('2026-12', {}, { idx: 1, error: 'synthetic retry' })
  assert.match(f.error(), /synthetic retry/)
  assert.notEqual(f.message(), 'Nothing recorded this week')
  await f.deliver('2026-11', {}, { idx: 1 })
  void f.intervals.get(3000)()
  await f.deliver('2026-12', {}, { idx: 2 })
  await f.deliver('2026-11', {}, { idx: 2 })
  assert.equal(f.error(), '')
  assert.equal(f.message(), 'Nothing recorded this week')
})

test('poll does not duplicate a pending read or rebuild an open draft', async () => {
  const f = await mount()
  await f.deliver('2026-12', December)
  void f.intervals.get(3000)()
  assert.equal(f.requests.length, 2)
  const col = f.document.querySelector('.col[data-day="2026-12-01"]')
  col.getBoundingClientRect = () => ({ top: 0 })
  const tap = new f.domWindow.Event('click', { bubbles: true })
  Object.assign(tap, { pointerType: 'touch', clientY: 120 })
  col.dispatchEvent(tap)
  const input = f.document.getElementById('draft-title')
  assert.ok(input)
  input.value = 'My unsaved draft'
  input.dispatchEvent(new f.domWindow.Event('input', { bubbles: true }))
  await f.deliver('2026-11', November)
  assert.equal(f.document.getElementById('draft-title'), input)
  assert.equal(input.value, 'My unsaved draft')
  const esc = new f.domWindow.Event('keydown', { bubbles: true })
  esc.key = 'Escape'
  input.dispatchEvent(esc)
  assert.ok(f.visible('November entry'))
})

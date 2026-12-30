import { test } from 'node:test'
import assert from 'node:assert/strict'

const settle = () => new Promise((done) => setTimeout(done, 20))
const node = () => ({ setAttribute() {}, addEventListener() {}, append() {}, replaceChildren() {} })

/** The App's page, run against stand-ins for gugu and the document, with what it asked of gugu counted. */
async function open(name) {
  const asked = { elsewhere: 0, draws: 0 }
  let changed
  globalThis.document = { querySelector: node, createElement: node }
  globalThis.gugu = {
    getContext: async () => ({ locale: 'en' }),
    readData: async (file) => { if (file === 'state.json') asked.draws++; return file === 'settings.json' ? '{"agentId":"a"}' : null },
    listAgents: async () => [{ agentId: 'a' }],
    installOn: async () => {},
    sendToBackground: async () => {},
    onBackgroundMessage() {},
    onAgentsChanged(listener) { changed = listener },
    // A page that asks again from the answer would never end: the sixth is left unanswered, so the test can say so.
    callProgram: () => (++asked.elsewhere > 5 ? new Promise(() => {}) : new Promise((done) => setTimeout(done, 1, { isError: true }))),
    reportError: (message) => { throw new Error(message) },
  }
  await import(`../app/app.js?${name}`)
  await settle()
  return { asked, change: () => changed() }
}

test('the page asks once where else WeChat is connected', async () => {
  const { asked } = await open('once')
  assert.equal(asked.elsewhere, 1)
})

test('agent changes that come together are one drawing', async () => {
  const { asked, change } = await open('burst')
  const before = asked.draws
  await Promise.all(Array.from({ length: 100 }, change))
  assert.ok(asked.draws - before <= 1, `drew ${asked.draws - before} times`)
  await change()
  assert.ok(asked.draws - before >= 2, 'a change after that is drawn again')
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { importInto } from '../app/lib/import-box.js'

const doi = '10.1038/nature14539'

function useHost(t, context, program = async () => ({ structuredContent: { title: 'Example paper', pdf: 'test-pdf' } }), files) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('Unexpected network request') })
  const before = Object.getOwnPropertyDescriptor(globalThis, 'gugu')
  Object.defineProperty(globalThis, 'gugu', { configurable: true, value: {
    getContext: async () => ({ capabilities: context }),
    callProgram: async (...args) => { calls.push(args); return program(...args) },
    files,
  } })
  t.after(() => { if (before) Object.defineProperty(globalThis, 'gugu', before); else delete globalThis.gugu })
  return calls
}

test('a group shelf on a phone does not call the desktop DOI importer even when the runtime exposes callProgram', async (t) => {
  const calls = useHost(t, ['files:read', 'files:write'])
  await assert.rejects(importInto({ chat: 'fixture-group' }, doi), { code: 'needs-desktop' })
  assert.deepEqual(calls, [])
  assert.equal(globalThis.fetch.mock.callCount(), 0)
})

test('a desktop App with program permission still imports a DOI through the original tool', async (t) => {
  const calls = useHost(t, ['agents:tools', 'files:read', 'files:write'])
  assert.deepEqual(await importInto({ chat: 'fixture-group' }, doi), { title: 'Example paper', pdf: 'test-pdf' })
  assert.deepEqual(calls, [['import_paper', { chat: 'fixture-group', ref: doi }]])
})

test('an arXiv DOI still uses the direct PDF path on a phone', async (t) => {
  const calls = useHost(t, ['files:read', 'files:write'], undefined, {
    list: async () => [],
    upload: async (_at, file) => [{ id: 'test-pdf', name: file.name }],
    create: async (at) => at,
  })
  const seen = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    seen.push(url)
    return url.startsWith('https://export.arxiv.org/')
      ? new Response('<feed><entry><title>Example arXiv paper</title></entry></feed>')
      : new Response('%PDF-1.0')
  })
  assert.deepEqual(await importInto({ chat: 'fixture-group' }, 'https://doi.org/10.48550/arXiv.1706.03762'),
    { title: 'Example arXiv paper', pdf: 'test-pdf' })
  assert.deepEqual(calls, [])
  assert.equal(seen.length, 2)
  assert.match(seen[1], /^https:\/\/arxiv\.org\/pdf\//)
})

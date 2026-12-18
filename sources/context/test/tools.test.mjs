import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import * as tools from '../app/tools.js'

const dataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'context-tools-'))
process.env.GUGU_EXTENSION_DATA_DIR = dataDir
const kept = async (file) => JSON.parse(await fs.readFile(path.join(dataDir, file), 'utf8'))

test('every export is a tool the host can start', () => {
  for (const [name, tool] of Object.entries(tools)) assert.equal(typeof tool.run, 'function', name)
})

test('a saved script is only kept: nothing marks it enabled', async () => {
  await tools.script_save.run({ id: 'gemini', name: 'Gemini', script: 'printf "global-rule\\t%s\\n" ~/.gemini/GEMINI.md' }, { agent: 'agent-1' })
  assert.deepEqual(Object.keys(await kept('scripts/gemini.json')).sort(), ['at', 'by', 'id', 'name', 'script'])
  assert.deepEqual(await fs.readdir(dataDir), ['scripts'])
  // An agent sees the scripts that come with the App too, to change one; a saved one of the same id replaces it.
  assert.deepEqual((await tools.read.run()).scripts.map((one) => [one.id, one.bundled === true]), [['claude-code', true], ['codex', true], ['gemini', false]])
  assert.equal(new RegExp(tools.script_save.inputSchema.properties.id.pattern).test('../x'), false)
})

test('findings are kept by folder, and a later save keeps who checked', async () => {
  const folder = '/home/someone/work dir'
  await tools.findings_save.run({ folder, status: 'checking', step: 'reading' }, { agent: 'agent-1' })
  await tools.findings_save.run({ folder, status: 'done', read: 3, items: [] })
  const finding = await kept('findings/-home-someone-work-dir.json')
  assert.deepEqual([finding.status, finding.by, finding.read, finding.folder], ['done', 'agent-1', 3, folder])
  assert.deepEqual((await tools.read.run({ folder })).findings.status, 'done')
})

test('a snapshot copies the files into the data folder and leaves the originals', async () => {
  const file = path.join(await fs.mkdtemp(path.join(os.tmpdir(), 'context-src-')), 'MEMORY.md')
  await fs.writeFile(file, 'before\n')
  const { snapshot } = await tools.snapshot.run({ files: [file] })
  assert.equal(await fs.readFile(path.join(dataDir, snapshot, '001-MEMORY.md'), 'utf8'), 'before\n')
  assert.deepEqual((await kept(`${snapshot}/snapshot.json`)).files, [{ file, copy: '001-MEMORY.md' }])
  assert.equal(await fs.readFile(file, 'utf8'), 'before\n')
})

test('read with no folder lists every folder\'s findings on this computer, for the page of another machine', async () => {
  assert.ok((await tools.read.run()).findings.some((finding) => finding.folder === '/home/someone/work dir'))
})

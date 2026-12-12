import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

// A chat's files as gugu.files gives a program: list a folder, create (ifExists: 'use'), open a JSON file live.
const chatFiles = new Map() // id -> { entry, data }
const fakeFiles = {
  async list({ chat, folder }) {
    const found = [...chatFiles.values()].filter((f) => f.entry.chat === chat && f.entry.folder === folder).map((f) => f.entry)
    if (!found.length) throw Object.assign(new Error('no such folder'), { code: 'not-found' })
    return found
  },
  async create({ chat, name, folder }, content, options) {
    const there = [...chatFiles.values()].find((f) => f.entry.chat === chat && f.entry.folder === folder && f.entry.name === name)
    if (there && options?.ifExists === 'use') return there.entry
    const entry = { id: `f${chatFiles.size + 1}`, chat, name, folder }
    chatFiles.set(entry.id, { entry, data: JSON.parse(JSON.stringify(content)) })
    return entry
  },
  async open(ref) {
    const file = chatFiles.get(ref.id)
    if (!file) throw Object.assign(new Error('not found'), { code: 'not-found' })
    return { entry: file.entry, data: file.data, saved: true, status: 'online', transact: (fn) => fn(), toJSON: () => JSON.parse(JSON.stringify(file.data)), onStatus: () => () => {}, close() {} }
  },
}

let dir
let line
const LANE = { agent: 'user:00000000-0000-0000-0000-00000000000a', agentName: '团队面板' }
const READER = { agent: 'user:00000000-0000-0000-0000-00000000000b', agentName: '团队只读工具' }
const CHAT = 'chat-1'
const boardOf = () => [...chatFiles.values()][0].data

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'mainline-test-'))
  process.env.GUGU_EXTENSION_DATA_DIR = dir
  globalThis.gugu = { files: fakeFiles }
  ;({ line } = await import('../app/tools.js'))
})
after(() => rm(dir, { recursive: true, force: true }))
beforeEach(() => chatFiles.clear())

test('the module exports the one tool and nothing else', async () => {
  assert.deepEqual(Object.keys(await import('../app/tools.js')), ['line'])
})

test('reading a chat without a board makes no file', async () => {
  assert.match(await line.run({ chat: CHAT }, LANE), /no 主线 board yet/)
  assert.equal(chatFiles.size, 0)
})

test('put makes the board in the App data folder, names the caller, and remembers the chat for the clock', async () => {
  const answer = await line.run({ chat: CHAT, task: '团队面板', action: 'put', pr: 'gugu#5134', title: 'Build the team panel', status: 'draft', say: '面板还是草稿' }, LANE)
  assert.match(answer, /Made the task "团队面板"\. gugu#5134 is at the end of the line\./)
  assert.match(answer, /doing: you/)
  const [file] = [...chatFiles.values()]
  assert.deepEqual([file.entry.folder, file.entry.name], ['.appdata/mainline', '主线.mainline.json'])
  assert.equal(Object.values(file.data.tasks)[0].who[LANE.agent].name, '团队面板')
  assert.deepEqual(await readdir(path.join(dir, 'chats')), [CHAT])
})

test('a merge blocked by a PR ahead is answered as REFUSED, not thrown, and stays on the board', async () => {
  await line.run({ chat: CHAT, task: '团队面板', action: 'put', pr: 'gugu#5134', title: 'panel' }, LANE)
  await line.run({ chat: CHAT, task: '团队面板', action: 'put', pr: 'gugu#5148', title: 'read tools' }, READER)
  const answer = await line.run({ chat: CHAT, task: '团队面板', action: 'set', pr: 'gugu#5148', status: 'merged' }, READER)
  assert.match(answer, /^REFUSED\. gugu#5148 was not set to merged: 1 PR ahead of it on the line is not merged: gugu#5134/)
  assert.match(answer, /BLOCKED: gugu#5148/)
  const task = Object.values(boardOf().tasks)[0]
  assert.equal(task.stop.pr, 'gugu#5148')
  assert.equal(task.stop.name, '团队只读工具')
  assert.equal(chatFiles.size, 1)
})

test('a refused change leaves the file as it was', async () => {
  await line.run({ chat: CHAT, task: '团队面板', action: 'put', pr: 'gugu#5134', title: 'panel' }, LANE)
  const before = JSON.stringify(boardOf())
  await assert.rejects(line.run({ chat: CHAT, task: '团队面板', action: 'move', pr: 'gugu#5134', to: 1, say: '这句不该写进去' }, LANE), /why is required/)
  assert.equal(JSON.stringify(boardOf()), before)
})

test('a page cannot change a line: there is no agent on its call', async () => {
  await assert.rejects(line.run({ chat: CHAT, task: 't', say: 'x' }, {}), /only an agent/)
})

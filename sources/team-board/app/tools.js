// 团队看板's one tool. Only a lead records; who records is whoever calls (gugu stamps `agent`, never an argument).
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { MARKS, STAGES, TASK_STATES, boardText, leadsOf, record as write } from './lib/core.js'
import { findBoard, openBoard } from './lib/board-file.js'

/** Resolves once the server has the change, so the write is not lost with the program. */
function whenSaved(f, ms = 15_000) {
  if (f.saved) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { off(); reject(new Error(`the board was not saved within ${ms / 1000} s (it is ${f.status})`)) }, ms)
    const off = f.onStatus(() => { if (!f.saved) return; clearTimeout(timer); off(); resolve() })
  })
}

const stageList = { type: 'array', items: { type: 'string', enum: STAGES } }

export const record = {
  description:
    "A chat's Team Board (团队看板). With only chat: read it. With task or version: record progress; only a lead (an agent that is not a sub-agent) may, and each task has one as its reporter. " +
    'task is matched by its title; give only what changed, and give now again to say nothing changed. ' +
    'Stages are written as listed, in order: 定位 (scope), 设计 (design), 拍板 (decide), 实现 (build), 我验 (your own check), 你验 (the person\'s review), 发布 (ship).',
  inputSchema: {
    type: 'object',
    required: ['chat'],
    properties: {
      chat: { type: 'string', format: 'gugu-chat', description: "The chat whose board this is (a topic uses its group's)." },
      task: { type: 'object', required: ['title'], properties: {
        title: { type: 'string' },
        now: { type: 'string', description: 'One sentence: where it stands.' },
        stage: { type: 'string', enum: STAGES },
        state: { type: 'string', enum: TASK_STATES, description: 'wait: waiting for a person.' },
        from: { type: 'string', description: 'The member who asked for it: user:<uuid>.' },
        reporter: { type: 'string', description: 'The lead who reports it: user:<uuid>. You, unless you hand it on.' },
        back: { ...stageList, description: 'Stages it was sent back from.' },
        skipped: { ...stageList, description: 'Stages it does not need.' },
      } },
      version: { type: 'object', required: ['name'], properties: {
        name: { type: 'string' }, note: { type: 'string' },
        rows: { type: 'array', items: { type: 'object', required: ['mark', 'text'], properties: { mark: { type: 'string', enum: MARKS }, text: { type: 'string' } } } },
      } },
    },
  },
  async run({ chat, ...input }, call) {
    const who = (id) => (id === call.agent ? 'you' : id)
    if (!input.task && !input.version) {
      const f = await findBoard(gugu.files, chat)
      if (!f) return 'This chat has no Team Board yet. Record something to make one.'
      try { return boardText(f.toJSON(), Date.now(), { who }) } finally { f.close() }
    }
    if (!call.agent) throw new Error('only an agent records')
    const [{ members }, agents] = await Promise.all([gugu.chats.members({ chat }), gugu.listAgents()])
    const by = { by: call.agent, now: new Date().toISOString(), leads: leadsOf(members, agents) }
    const f = await openBoard(gugu.files, chat)
    try {
      write(f.toJSON(), input, by) // on a copy first: a refused record leaves the live file as it was
      let did
      f.transact(() => { did = write(f.data, input, by) })
      await whenSaved(f)
      // The background page asks on time in the chats listed here: one empty file per chat.
      const dir = path.join(process.env.GUGU_EXTENSION_DATA_DIR, 'chats')
      await mkdir(dir, { recursive: true })
      await writeFile(path.join(dir, encodeURIComponent(chat)), '')
      return `Recorded: ${did.join(', ')}.`
    } finally {
      f.close()
    }
  },
}

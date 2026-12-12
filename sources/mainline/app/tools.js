// 主线's one tool. Every export is a tool (gugu's tools.js rule); the rules live in lib/core.js.
//
// `line` reads a chat's board and, with `action`, makes one of three changes: put a PR on a task's line, move it, set
// its status. Who is doing the task is whoever calls (gugu stamps `agent`, never an argument); the lead and the
// one-sentence report ride along on the same call. The page has no way to write any of it.
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { act, boardText } from './lib/core.js'
import { findBoard, openBoard } from './lib/board-file.js'

/** Resolves once the server has the change: the call ends only then, so the write is not lost with the program. */
function whenSaved(f, ms = 15_000) {
  if (f.saved) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { off(); reject(new Error(`the board was not saved within ${ms / 1000} s (it is ${f.status})`)) }, ms)
    const off = f.onStatus(() => { if (!f.saved) return; clearTimeout(timer); off(); resolve() })
  })
}

/** The background page reminds on time for the chats listed in the App's data folder: one empty file per chat. */
async function rememberChat(chat) {
  const dir = path.join(process.env.GUGU_EXTENSION_DATA_DIR, 'chats')
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, encodeURIComponent(chat)), '')
}

export const line = {
  description:
    "The PR line of a task on a chat's 主线 board. Without action: read the board (one task with task, else all). " +
    'With action, one change, then the line as it is now: put — put a PR at the end of the line (title required; with: ' +
    'a PR already on the line it must merge together with); move — move a PR to place `to`, with one sentence `why`; ' +
    'set — set a PR to draft, open or merged. Merging is done in the terminal; afterwards set it to merged here. That is ' +
    'refused (the answer starts with REFUSED) while a PR ahead of it on the line is not merged, and names them: merge ' +
    'those, or move this one ahead. ' +
    'Nothing changed? set a PR to the status it already has: that counts as your update. Add say (one sentence on ' +
    'where the work stands) and lead (who you report to) to any call.',
  inputSchema: {
    type: 'object',
    required: ['chat'],
    properties: {
      chat: { type: 'string', format: 'gugu-chat', description: "The chat whose board this is (a topic uses its group's)." },
      task: { type: 'string', description: 'The task: its name. A name the board has not seen makes a new task, on put or with say.' },
      action: { type: 'string', enum: ['put', 'move', 'set'] },
      pr: { type: 'string', description: 'repo#number, e.g. gugu#5148, or the pull request URL.' },
      title: { type: 'string', description: "put: the PR's title." },
      status: { type: 'string', enum: ['draft', 'open', 'merged'], description: 'put: draft or open (open unless you say). set: the status now.' },
      with: { type: 'string', description: 'put: a PR on this line that this one must merge together with; they share one place.' },
      to: { type: 'integer', minimum: 1, description: 'move: the place to move to, 1 = first.' },
      why: { type: 'string', description: 'move: one sentence on why the order changes.' },
      say: { type: 'string', description: 'One sentence on where the task stands, 120 characters at most.' },
      lead: { type: 'string', description: 'Who you report to on this task: user:<uuid> or aid:<uuid>.' },
    },
  },
  async run({ chat, ...input }, call) {
    const who = (id) => (id === call.agent ? 'you' : id)
    const writes = input.action !== undefined || input.say !== undefined || input.lead !== undefined
    if (!writes) {
      const f = await findBoard(gugu.files, chat)
      if (!f) return 'This chat has no 主线 board yet. Put a PR on a line to make one.'
      try { return boardText(f.toJSON(), input.task, { who }) } finally { f.close() }
    }
    if (!call.agent) throw new Error('only an agent changes a line')
    const by = { by: call.agent, name: call.agentName ?? call.taskTitle ?? null, now: new Date().toISOString() }
    const f = await openBoard(gugu.files, chat)
    try {
      // On a copy first: a refusal must leave the live file as it was.
      act(f.toJSON(), input, by)
      let result
      f.transact(() => { result = act(f.data, input, by) })
      await whenSaved(f)
      await rememberChat(chat)
      // A merge held back by PRs ahead of it is an answer, not a failure of the App: gugu tells an agent to consider
      // forking the App after a tool error, which is the wrong advice here.
      return `${result.refused ? 'REFUSED. ' : ''}${result.message}\n\n${boardText(f.toJSON(), result.task, { who })}`
    } finally {
      f.close()
    }
  },
}

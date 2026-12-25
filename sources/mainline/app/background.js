// 主线 — background page: the clock. Every interval it reminds each agent on an unfinished task to update its line.
//
// It knows a chat's board from a file in the App's data folder, `chats/<chat id>`: the tool writes one when an agent
// first changes a board on this computer, and a page says so when it opens one. Several computers may run this page
// for the same board; before reminding, each writes its claim on the slot into the board's `asked`, waits a moment,
// and sends only where its own claim is the one that stayed. A reminder is a whisper in the chat, so it reaches any member's agent.
import { dueReminders } from './lib/core.js'
import { wordsFor } from './lib/words.js'
import { findBoard } from './lib/board-file.js'

const g = window.gugu
const TICK_MS = 60_000
const CLAIM_MS = 5_000
const ME = crypto.randomUUID()
const boards = new Map() // chat id -> live file

async function chats() {
  const entries = await g.listData('chats').catch(() => [])
  return entries.filter((entry) => entry.kind === 'file').map((entry) => decodeURIComponent(entry.path.split('/').pop()))
}

async function board(chat) {
  const open = boards.get(chat)
  if (open && open.status !== 'gone') return open
  const f = await findBoard(g.files, chat)
  if (f) boards.set(chat, f)
  return f
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function tick() {
  for (const chat of await chats()) {
    try {
      const f = await board(chat)
      if (!f) continue // the chat has no board (yet, or any more)
      const { slot, reminders } = dueReminders(f.toJSON(), Date.now())
      if (!reminders.length) continue
      // Claim the slot for each agent, wait for the other computers' claims to arrive, and send only where ours stayed.
      f.transact(() => {
        if (!f.data.asked) f.data.asked = {}
        for (const { agent } of reminders) if ((f.data.asked[agent]?.slot ?? '') < slot) f.data.asked[agent] = { slot, by: ME }
      })
      await sleep(CLAIM_MS)
      const t = wordsFor((await g.getContext()).locale)
      for (const { agent, tasks } of reminders) {
        if (f.data.asked?.[agent]?.by !== ME) continue
        try {
          await g.dispatch(t.reminder(tasks), { to: { chat, member: agent }, refs: [{ file: f.entry, label: t.app }] })
        } catch (error) {
          // Gone from the chat: nothing to remind. Anything else is said, not swallowed.
          if (error?.code !== 'not-found') g.reportError(`Mainline could not remind ${agent} in ${chat}: ${error?.message ?? error}`)
        }
      }
    } catch (error) {
      g.reportError(`Mainline could not read the board of ${chat}: ${error?.message ?? error}`)
    }
  }
}

let running = null
const run = () => { running ??= tick().finally(() => { running = null }) }

g.onViewMessage((message) => {
  if (message?.type !== 'chat' || typeof message.chat !== 'string') return
  g.writeData(`chats/${encodeURIComponent(message.chat)}`, '')
    .then(run)
    .catch((error) => g.reportError(`Mainline could not remember the chat ${message.chat}: ${error?.message ?? error}`))
})
setInterval(run, TICK_MS)
run()

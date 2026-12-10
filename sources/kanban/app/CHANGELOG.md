# Changelog

## 2.1.2

The card in a message no longer shows the word "null" under a card that has no next step, question or wait: the empty
line was handed to the DOM, which draws a null as text.

## 2.1.1

The product page no longer says a chat file's version history keeps a 1.x board's old content: chat files have no
versions. Nothing else changed.

## 2.1.0

- A card in a message (owner 11-20: a task card widget): a new widget view, `card`. Its data names only the board file
  and the card (`{ board, card }`). The card's title, state, holder, checklist and next step or question are read from
  the board file and redrawn on each change, so the card in the chat follows the board. A tap opens the board on that
  card, as a cited card's pill does. A card no longer on the board, or a board no longer readable, says so.
- `kanban__set` on a chat's board ends with the exact `widget_send` arguments for that card. The skill says when to
  send it: taking a card handed over in the chat, asking the owner, finishing one people wait for.

## 2.0.2

- 引用 (owner: a card should be citable): a card's menu — gugu's own, on right-click, the menu key, or a long press on a
  phone — and its sheet have 引用. It drafts gugu's own 引用 pill into the board's chat composer, as a file's or a
  message's: the board file at that card (`refs: [{ file, at: { card }, label: "<id> · <title>" }]`); the person sends
  it. A click on the pill opens the board on that card (`onLink`), also when it is what opens the page; an agent reading
  it has the card's id. Only a chat's board: this computer's names no chat. The menu row has no icon yet: the host's App
  menu does not carry one before API 60.
- 主管 (owner: the person's done goes to a lead): a chat's board may name one agent of the chat as its lead, from the
  header (未设主管 until one is) or with `kanban__set { chat, lead }`. It is kept in the board file (`lead`) and logged
  on the board (`board.log`, shown in `kanban__board`'s log). When a person marks a card done or reopens it, the page
  says so in the chat, @ the lead, in that person's name (`dispatch` to `{ chat, member }`, `visible`; new capability
  `chat:relay`): the lead may be another person's agent, which a message to one's own agents does not reach. Agents' own
  changes tell no one. The skill says what a lead does with it.

## 2.0.1

- 交给…: the sheet is gugu's `pickAgent` in the board's words: the card's title and one line, no text box, no card id
  or tool names. Once an agent is picked the page sends it the words for taking the card (`dispatch` to that agent);
  the card's log says whom it was handed to; cancelling sends nothing. A host without `pickAgent` keeps 2.0.0's sheet.
- A hand-over that fails: the card's sheet says why. When the host answers `not-found` (no online computer of the person's
  has that agent), it says so in words; any other refusal shows the host's reason, with the agent's name in place of its id.

## 2.0.0

A redesign (owner 11-15: 「太杂太乱了」 … 「要做得越简洁清晰精致越好」). One object, the card; one list grouped by state;
two agent tools. Design: gugu-base `evidence/kanban-redesign/DESIGN.md`.

- A card is title, holder, wait (on the owner with a question and answers, or on something else), next, checks, note
  and log. Its state is read from it, never set. Every write logs itself with its author; `done` is refused while a
  check is open or a question pending, and says which.
- The page is one list: 等你 (questions with their answers as buttons; one tap answers, 5 s to undo, then the holder
  is told), 进行中 (live status from the task list, stopped first), 等别的, then 没人接 and 完成 folded. A card opens
  as a bottom sheet on a phone and beside the list on a desktop.
- Tools: `board` (read; a chat with no board makes no file) and `set` (the only write). The 15 1.x tools are gone.
  A program cannot know the caller's chat or machine: `chat` is passed, the holder's name comes from gugu's task name,
  and the page fills in the machine.
- Cut: columns, drag, progress, due / dest / head, wait kinds, links and the file viewer, PR sync, the decision ledger,
  the team view and agent panel, supervisor marks, the 45-minute stale flag, the board switcher.
- 1.x boards convert on their first 2.0 write (a read converts a copy); nothing is lost — what has no field goes into
  the note or the log, card-less decisions onto one done card. A 2.0 file keeps the four 1.x columns and an empty
  `links` on each card, so a member still on 1.x sees an empty board and its `filled()` writes nothing over the cards.

## 1.6.1

On a phone: a column's Rename / Delete menu no longer lies open over the cards where the WebView has no `popover` (before
Chrome 114); there the column menu is not offered. The page title and tabs fit one line without the card count, and a
card's holder no longer runs off the screen with its device name.
The fleet card's four numbers share the card's width, and clicking a card again opens the board's team view in the same
tab rather than a new one each time; when the host refuses to open it, the card says why.

## 1.6.0

One page for the board and the fleet (owner 11-08): 看板, 团队 and 决策 are views of the same page, so the org chart can
no longer strand the person in a tab with no way back.

- The org chart was a second tab (`org`) the board opened with `openLink`; it had no toolbar and no link back, and in
  the Dock and on a phone it replaced the board. The tab is gone: the views switch in the page, and the fleet message
  card opens the board on its 团队 view (`?view=team`).
- Who holds what: a card's holder (the newest task linked to it) shows with its face, name and state on the card; a
  row of faces narrows every view to one holder or to the unclaimed cards, and holds across views. The 团队 view lists
  each lane's cards beside it and the unclaimed cards in a column of their own.
- One panel for a card or an agent, each leading to the other. An agent's panel keeps the chart's actions (message,
  transcript, PR, move under, hand over, archive, supervisor mark). An unclaimed card can be given to an agent
  (派给…), which is told to claim it with the tools.
- What waits on the person shows above every view, in its card and under 决策, and is answered there; a plain wait on
  the person (no question) is answered with a line that goes to the holder and clears the wait. Messages to agents name
  the board and card so they can act on them with the tools.
- Agents: `list` starts with `yours`, `waitingOnOwner` and `unclaimed`, and gives each card its `holder` and question;
  the tool descriptions and the skill describe the one page and the answer coming back as a message.

## 1.5.2

- A question asked on a card no lane holds (a supervisor's own card, a card whose task ended) now waits on the person
  like the others: counted in 等你拍板 on the message card, listed first on the chart, and the answer goes back to the
  agent that asked. Before, the chart said nothing waited while the ledger held the question.
- The message card no longer writes "null" after the machines when every machine answers.

## 1.5.1

- The agents' one-line instructions are back under 160 characters: gugu 0.3.1 refused the 1.5.0 manifest, which
  hid Teamboard from its market. The fleet tools are described in the kanban skill.

## 1.5.0

舰队 (Fleet): the fleet's org chart on a chat's board (App interface 26).

- A new tab draws the person, each machine's supervisor and the lanes under it, across every computer the person
  uses (`listAgents({ report: true })`), joined with the cards the lanes claimed. In layers: first what waits on the
  person (questions with their answers as buttons), then the others' waits by kind (review, merge, CI, another lane,
  quota), then the chart; a lane opens to its wait, progress, destination and pull request, with message, transcript
  and PR one click away, and everything else under More.
- Lane fields on a card: `waitKind` (with `waitWho`, `waitSince`), `dest`, `head`; a pull request link carries CI,
  review, merged and head from `sync_prs`. Old pages ignore them; the board's version stays 1.
- A decision ledger in the same board file (`decisions`): `ask` (a lane's question), `decisions` (what is in force for
  a lane, its machine, the fleet and its release). Only the person decides, on the chart: no tool answers or records
  a decision, and whoever asked a question cannot answer it.
- Handoffs (`handoff.offer` from the chart, `handoff_accept` by the new lane), supervisors (`supervisor`: agents only
  add the mark, the person removes it), and archive / move-under requests that the page sends to the machine's
  supervisor. The page pre-checks (not a supervisor or a root, the supervisor named, an accepted handoff or a synced
  PR, nothing under it on any machine, the lane's name typed); the supervisor checks again itself and refuses what
  does not hold (skill kanban).
- A message card (`fleet` tab, `widget`): four numbers and the machines, read when shown; a click opens the chart.
- `agents:control` becomes `agents:control:all-machines`: `agents:control` tells only agents this App started, and the
  chart's messages, answers and requests go to lanes and supervisors the person started, on any computer. Every
  such message is sent from a person's click (`dispatch` with a gesture); the App sends nothing on its own.


## 1.4.0

App interface 25: a task's or project's files are picked a folder at a time (`files.list({ workspace, folder })`); file links open as `{ workspace: 'session:<id>' | 'project:<id>', id }`; a task's tab (which now also has its private chat) keeps this computer's board; `ctx.workspace` replaces `ctx.session`. English tab and toolbar titles (`localized.en.tabs`): Teamboard, New card.

## 1.3.0

App model v2 (App interface 24): `description` gives way to `subtitle` and `contributes.instructions`; the market page reads `store/` (about, screenshots, whats-new); README.md and this file are for the repository only.

## 1.2.4

- The market's first image shows the current board: the promo now frames the 1.2.0 board screenshot (`screenshots/1.jpg`) in place of the earlier English board with gray columns.

## 1.2.3

- A markdown file shown in a card reads its front matter as the host draws it for a file: a property list instead of a heading. A card's own note is not a file and is drawn as before.

## 1.2.2

- A press that carried a card never opens it on release, however long after Esc the mouse comes up: the press is marked when the carry starts and its click is ignored, in place of 1.2.1's 400 ms window. A drop uses the same mark.

## 1.2.1

- Cancelling a carried card with Esc no longer opens it when the mouse is released.

## 1.2.0

- A lighter, denser board after Linear's: each card is its title with the assignee beside it and one line of facts (task status, due date, attachments, a small progress bar, when it changed); each column has a status ring and its count, with add and more on hover.
- Carrying a card: it lifts and follows the pointer, the column under it lights up and shows where it will land. Dropped into Done, it flashes once and a note offers Undo.
- Empty columns and an empty board say so; the empty board offers New card.
- Narrow panels and phones show the board as a list: sections with rows, in progress first.
- A linked task without an agent is named in text (the host no longer has the `bot` icon).

## 1.1.4

- Explicitly declare shared board state as App data when created or opened, so folders can hide it by default. Linked documents remain ordinary files. Requires App API 18.

## 1.1.3

- Keep New card commands received while the board is loading and execute them once its first state arrives.

## 1.1.2

- Offer New task and Link task on phones whose host supports dispatch.
- Read task lists and status changes directly from the host on both phone and desktop.

## 1.1.1

- Hand cards to linked agents and start new tasks through the unified dispatch API (App API 15).
- Tasks started from a shared board join its chat so the new agent can claim and update the card.
- Show the host's refusal reason when a linked file cannot be opened beside the board.

## 1.1.0

- Opened in a chat, Teamboard is that chat's board file (App API 14 `chatFile`): opening it from the chat's Apps and opening `协作看板.board.json` from the folder show the same tab, the folder one with a way back to the folder.
- Needs a gugu with App API 14 (OpenDCAI/gugu#262). Builds before it, 0.2.58 ones included, know only API 13 and are handed 1.0.6; `engines` stays `>=0.2.58`, the lowest version line that carries #262.

## 1.0.6

- Let agents address a specific shared board by file ID. Renamed boards stay independent; a supplied chat must match the file’s source chat.

## 1.0.5

- Declare desktop and phone support for the human interface (App API 12).

## 1.0.4

- Create cards in the host App dialog on desktop and phone. The draft stays open when saving fails; it uses the board's existing save path and can include a note and the current task.

## 1.0.3

- Show unavailable linked tasks and working copies beside their links instead of raising a board-wide error.
- Let people dismiss other errors.

## 1.0.2

- Add promotional artwork as the first market image; preserve the existing screenshots.

## 1.0.1

- 卡片详情改为先阅读、点击才编辑：标题、说明在原处编辑；属性排成标题下的一行，点击某一项只编辑这一项，回车或离开即保存，Esc 放弃。
- 关联操作收进「添加」菜单；行上的操作在鼠标悬停时显示（触屏上始终显示）。
- 属性名称调整为：状态、负责人、进度、等待、下一步、截止日期、更新时间。

## 1.0.0

看板与车道面板合并为「协作看板」。

- 群看板：在群、私聊、话题的右栏打开，看板保存在群文件夹中，群成员和各自的 agent 共同推进，修改实时同步；手机上也可以查看和修改。左侧栏可在本机看板和各群看板之间切换。
- 进度：卡片新增进度、在等、下一步、截止；显示等待原因；关联了任务、处于进行中且超过 45 分钟未更新的卡片显示为未更新。
- 「需要处理」筛选：有等待事项或关联任务待批准、待回复的卡片。
- 卡片显示 agent 头像、任务所在电脑和更新时间；任务状态包括你其他电脑上的任务。
- 在每列底部添加卡片；删除卡片移入「更多」菜单；窄屏下各列纵向排列，进行中和待验收在前，待办和完成默认收起。
- agent 工具新增 `update`（进度、在等、下一步、截止）；所有工具可传 `chat` 操作群看板；`link` 可关联群文件。
- 权限：读取 agent 状态的范围扩大到你的所有电脑（`agents:read:all-machines`）。

## 0.2.1

市场上名字下面加一句副标题，产品页加三张真实使用截图；App 协议版本改为 8（只发给支持副标题的咕咕）。

## 0.2.0

- 在旁边打开：卡片关联的文件和任务可在看板旁边打开，关闭后看板保持原样。Markdown、文本、图片、视频仍可在卡片内直接查看。
- 关联项目文件：可从本机项目文件夹中选择文件关联到卡片。
- agent 通过工具所做的修改会立即显示在看板上。

## 0.1.2

- 在手机上打开不再出错：手机上没有后台页，看板读不到也改不了，页面只显示「看板仅支持在电脑上使用」。

## 0.1.1

- 界面文案改为规范用语：任务状态显示为运行中、后台运行、待批准、待回复、本轮完成、已停止；按钮改为关联任务、关联任务文件、关联群文件、转给任务、新建任务、打开任务。
- 删除界面上关于平台后续能力的说明；暂不支持在卡片内预览的文件类型，显示「此类文件暂不支持在卡片内预览」。
- 市场描述、示例和 README 同步调整。

## 0.1.0

- 本机任务看板：默认四列（待办、进行中、待验收、完成），可添加列、重命名列；卡片可拖拽排序，窄屏下逐列显示。
- 可在左侧栏、任务页标签、群、私聊、话题右栏中打开，各入口数据同步；数据仅由 App 自身的程序写入，多处同时修改不会丢失。
- 卡片可关联本机任务并显示任务状态，待处理的卡片数显示在标签角标上。
- 卡片可关联任务文件、群文件、链接、PR、群消息；Markdown、文本、图片、视频可在卡片内查看，Markdown 和文本可在卡片内编辑。
- agent 工具 `list`、`get`、`create`、`claim`、`move`、`comment`、`link`，以及 skill `kanban`。

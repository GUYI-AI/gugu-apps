## 0.6.5

The bookshelf identifies a paper whose notes did not load in that paper’s subtitle. The paper can still be opened.

书架会在对应论文的副标题中显示「笔记没读到」，论文仍可打开。

## 0.6.4

- New icon.

## 0.6.3

The phone bookshelf shows the desktop-import notice for a plain DOI instead of asking for a local program. Direct arXiv PDF imports and the desktop importer are unchanged.

## 0.6.2

Market listing only: a new Chinese subtitle and a rewritten description that opens with the reading group. The App's code is unchanged from 0.6.1.

## 0.6.1

Market listing: a new cover, an illustration of four cups and a shared paper on a round table, replaces the framed screenshot. The Chinese text says 智能体 instead of "agent". Nothing else changed from 0.6.0.

## 0.6.0

App interface 72: gugu has groups and no projects, and a folder on a computer is mounted on a group. A PDF on this computer is in a folder mounted on a group (the workspace `folder:<device>/<path>`) or in the calling session's working copy; a chat's PDF (`paper`) and a working copy's (`path` alone) work as before. The tools take `folder` (the folder's absolute path, as `group_folder_list` gives it) and `device` (the computer it is on, its `device_id`) where they took `project`; a tool's program cannot learn this computer's id, so the agent passes it, and the reader writes both into what it hands an agent. 「问 agent」 on a group folder's PDF names that folder, its device and the PDF's path; 「新建任务」 starts a task working in the folder, in the group when the reader is drawn in it, and is offered only when the folder is on this computer. The library on the App's own page lists the papers in the person's chats and imports into one of them; it no longer lists or imports into a folder on this computer, since a page outside a group is not told a group's folders, and says to open such PDFs from the group's folder. A client before interface 72 keeps 0.5.2.

## 0.5.2

Links to a paper and its places are `gugu-file://<id>#page=…` with no `?v=` (chat files no longer have versions), and a
PDF replaced in the chat is read again rather than answered from the copy read before.

## 0.5.0

App interface 25: places are `{ chat }` or `{ workspace }` (a session's working copy, a project's folder); a task's shelf walks its working copy a folder at a time; the library reads a project's top and 论文/; a task's tab keeps its working copy's shelf although it now has a private chat too; tools take the same places.

## 0.4.0

App model v2 (App interface 24): `description` gives way to `subtitle` and `contributes.instructions`; the market page reads `store/` (about, screenshots, whats-new); README.md and this file are for the repository only.

# 论文共读

## 0.3.9

- New market images: the promotional cover and three light screenshots show the reworked reader (quote-led highlight cards, the selection bar, the chat's discussion of a passage).

## 0.3.8

- Lead each highlight card with its quote (book face, full ink, the marker colour beside it) and one quiet line under it: a page capsule, who marked it, and one discussion count in the corner.
- Highlight tabs show counts; small 全部 / 我的 / 有讨论 filters; only the selected card opens its thread, with names and the agent mark from gugu, a one-line reply beside 问 agent, and Delete under ⋯ for the marker.
- 问 agent on the selection bar is a text button: gugu no longer has a generic agent glyph (`bot`).
- Show where other readers are (「在第 N 页」); on narrow panels the title and the tools take a row each.

## 0.3.7

- Hand passages to a composer or a new task through the unified dispatch API (App API 15).

## 0.3.6

- Declare desktop and phone support for the human interface (App API 12).
- Keep touch drags in the PDF region tool so they finish a selection on phones.

## 0.3.5

- Add promotional artwork as the first market image; preserve the existing screenshots.

## 0.3.4

- 项目里的 PDF「问 agent」改由咕咕自己的选择框选发送位置（我的任务或对话），App 不再列出任务；「新建任务」改成划词工具条上「问 agent」旁边的独立按钮（只在项目里的 PDF 上出现）。App 协议版本改为 10，去掉 `agents:read:all` 权限。

## 0.3.3

- 修复 PDF 文字层拖选落在行间空白时选区扩到页面底部的问题：跟随 PDF.js 的 `endOfContent` 选择锚点，并在拖选期间维护选择状态。

## 0.3.2

市场上名字下面加一句副标题，产品页加三张真实使用截图；App 协议版本改为 8（只发给支持副标题的咕咕）。

## 0.3.1

- 手机等窄屏上，App 页的导入框不再被「存放位置」挤成一条细缝：输入框先占一行，按钮放不下时换行。

## 0.3.0

- 一个人也能用：App 自己的页里，导入条一直在，「存放位置」可选本机的项目文件夹（也可选群）；导入后直接打开阅读页。还没有项目时，页上说明在哪里添加。手机上读不到本机项目，页上会说明。
- 一个人用时问 agent：从本机的任务里挑一个，或在论文所在的项目里新建任务；原文、页码、项目和路径放进那个任务的输入框，由你发出。需要新权限「读取本机任务」（agents:read:all）和「新建任务」（agents:control）。
- agent 的工具认本机项目里的论文（参数 `project` + `path`）；`cite` 对本机的论文给出指向文件的链接（`路径#page=…&h=…`），在任务里点一下回到原文那一处。
- 本机项目里也能导入 DOI 和链接（由本机的程序下载），不只限 arXiv。
- 需要支持 App 接口 7 的咕咕（任务聊天里的文件链接带位置）；更早的咕咕在市场上拿到的仍是 0.2.0。

## 0.2.0

- 每处划线旁边显示它在群里被讨论过几次（群消息里指向这一段的胶囊）；点开就是那几条消息，再点一条跳到群里那一条。需要新权限「读群消息」（chat:read），以及支持 App 接口 6 的咕咕。
- 每个地方都能用：App 自己的页（左栏图标）里的论文库，点一篇就在原地打开同一个阅读页；群右栏、私聊、话题、任务页签里的阅读页都一样，顶栏都能导入。
- 任务里的 PDF：笔记写在工作区里 PDF 旁边；问 agent 时，原文、页码和路径放进任务的输入框（任务里的 PDF 没有胶囊）；做不了的地方（「讨论过几次」）会当场说明原因。
- agent 的工具也认任务工作区里的 PDF（参数 `path`）。

## 0.1.2

- 图标改回不带咕咕形象：蓝底上一页论文、一行黄色高亮，加一个讨论气泡（「共读」）。

## 0.1.1

- 新图标：戴眼镜的咕咕捧着一页论文，其中一行划了黄色高亮。和咕咕其他 App 同一个画风，小尺寸下也认得出。

## 0.1.0

- 第一版。群文件夹里的 PDF 用它打开：划线（四色）、框选图表和公式、每处划线一个讨论串；谁在读第几页，点头像跟着读。
- 选一段「问 agent」：这一段作为胶囊放进群的输入框，@ 谁、问什么由你定；agent 的回答也带胶囊，点一下回到原文那一处。
- 书架（群右栏）：贴 arXiv 编号、DOI 或链接导入一篇，或上传 PDF；每篇显示划线数、谁在读、你的掌握度。
- 学习卡：agent 出的卡都挂着原文出处；每个人的复习按间隔重复排程，错题和掌握度记在群里，换台设备接着复习。
- 给 agent 的工具：读全文、找证据、引用（返回胶囊）、评论、出卡、导入；skill `paper-club` 讲读书会里的做法。

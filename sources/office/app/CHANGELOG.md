# Changelog

## 0.6.10

表格和演示稿选中后不再出现浮条，也不再预留底部空白。右键或长按选区打开文件菜单，点「引用」放进聊天草稿，在「更多」里交给智能体或取消选择。按住后拖动仍可框选。

Sheets and slides now share the file menu. Select content and right-click or hold to cite it. Find Hand to agent and Clear selection under More. Holding and dragging still selects a range. The floating toolbar and its reserved space are gone.

## 0.6.9

**The sheet shows conditional formats on values and text.** A rule that compares a cell with numbers or words written in
it (greater, less, equal, between and their opposites), or looks for text in it (contains, does not contain, begins,
ends), now draws its font colour, bold, italic, underline, strike and fill. Rules that need a formula worked out, colour
scales, data bars and icon sets are still not drawn.

**表格页画出按数值和文字设的条件格式。** 和规则里写的数字或文字比较（大于、小于、等于、介于及其反面）、按文字匹配
（包含、不包含、开头是、结尾是）的规则，现在画出字色、加粗、斜体、下划线、删除线和底色。要算公式的规则、色阶、数据条
和图标集仍不画。

## 0.6.8

- 更新了市场里的截图。

## 0.6.7

**An open document says when its update is being read.** The previous view stays visible while the new file opens. If
the read fails, the previous view remains and the existing error and retry appear. This change adds no cache or extra file read.

**文件更新时会提示正在读取新版本。** 旧版本在读取期间继续显示。若读取失败，保留旧版本并提示出错、可重试；不增加文件缓存。

## 0.6.6

**A part honest about its size but far too big is turned away, not opened.** The page reads a .pptx / .xlsx / .docx by
inflating each part itself; it already refused a part that unpacks past the size its zip claims, but a part whose zip
*honestly* says it is enormous (a few KB of deflated zeros that unpack to 1 GB) was still inflated in full and could
take the page's webview down. Now each part is held to an absolute ceiling whatever its zip declares — 128 MiB for one
part, 256 MiB across a single open — refused cleanly after the first slices rather than after the whole thing. Aligned
with the client's own Office preview (gugu DocumentPreviewContent). No interface change; a client on 0.6.5 is unaffected.

## 0.6.5

**The skill names a file and the moment it was read separately.** `download_file` answers `file` (the file's link) and
`stamp`; saving back passes both (`message_send` or `file_put` with `file`, `stamp` and `file_path`), no longer a link
with `?stamp=` inside. A read-only file answers no stamp; the agent's copy goes in as a new file (附件 by default, or
`folder`). App interface 76 (where the agent file tools took one parameter style); a client before it keeps 0.6.4.

## 0.6.4

**The skill saves a file back by its stamp, not as a next version.** Chat files have no versions: the skill downloads a
deck or workbook with `download_file` and saves it back with the file link that download answered
(`gugu-file://<id>?stamp=…`), through `message_send` or `file_put`. If someone changed the file since it was read, the
save is refused and the agent reads it again. A read-only file is never changed: the agent saves its copy as a new file.
The product page no longer says older versions stay in a history. App interface 71 (where `download_file` and the stamp
came in); a client before it keeps 0.6.3.

## 0.6.3

**A file someone else changed is drawn again.** Chat files no longer have version numbers, so the open file was never
seen to change and stayed as first drawn. What is on screen now follows the file by when it was saved (`updatedAt`):
saved since, by anyone, and it is drawn again in place (or, with picks waiting, the banner says it changed). The banner
no longer names version numbers, and the pills name the file and the place without a version.

## 0.6.2

A workbook's columns and rows can be sized, as a spreadsheet sizes them: a column letter's right edge or a row number's bottom edge, dragged (the pointer turns into the resize arrows over it), sizes that column or row; a double click on the edge gives it back the file's size. The sizes are this view's only: nothing is written to the file, and a new version of the file drawn in place keeps them. A finger on a phone still scrolls and picks, as before.

## 0.6.1

App interface 68: a right click on a deck or a workbook is gugu's own file menu, the same one every file in gugu has. What is picked (the cell, range or shape under the pointer is picked first, as before) is that menu's selection: Copy copies its words (cells as a spreadsheet copies them, a tab between cells, a line per row), Quote Selection puts it in the composer as the pick bar's 「放进输入框」 does, and Copy gugu URL points at it. The menu no longer has Gugu Office's own 「放进输入框」「交给 agent」「全部取消」; the pick bar keeps them. A client before interface 68 keeps 0.6.0.

## 0.6.0

Gugu Office's own page lists only the decks and workbooks opened lately (`gugu.files.recent`, one ask, the same on every device). It no longer reads a chat's whole folder: in a chat of a few thousand files that read and drawing every row took seconds. Gone with it: the search, 「本群 / 所有群」, the kind and chat pickers. A page drawn for a chat has 「群文件」, which opens that chat's folder in the Files App, and keeps 「新建」 (a name the folder has already gets the host's ` (2)`).

## 0.5.1

- The skill fetches a deck or workbook with `message_download_file` (its `gugu-file://` link) and saves the changed copy back with `message_send` `{ file, file_path }` as that file's next version — the host's one way in and out for a file's bytes. It no longer names `workspace__read`, which the Files App no longer has, nor `message_send_file`. Needs gugu 0.3.7.
- A file opening for the first time draws nothing until it is shown: the host's loading mark stays, with no 「正在打开…」 line first, as the Files App does.
- A file whose cloud copy is gone or cannot be read now says so, in the Files App's words, instead of a failed read.
- The place a pill points at is tinted on a phone too (no `color-mix`, which WebView 113 does not draw).

## 0.5.0

App interface 56: a deck and a workbook are drawn as the host's file tile (`<gugu-file-mark tile>`) wherever they show, the same as every other file: in the Files App (the manifest declares no `fileIcons` any more), and on Gugu Office's own page (its list, the 「新建」 menu, the blank deck card). Its own xlsx.png and pptx.png are gone. A client before interface 56 keeps 0.4.x.

## 0.4.2

The page around a file takes gugu's palette: a sheet's row and column headers, a picked header, a pick's tint, the pick bar's shadow and the 「新窗口打开」 button follow the theme (in dark the headers are dark beside the white paper). Cells and slides are still the file's own colours.

## 0.4.1

Right click on a slide or a sheet opens the host's menu (`gugu.showContextMenu`) with what the pick bar does: 放进输入框 / 交给 agent / 全部取消. What is under the pointer is picked first, unless a pick already covers it, as a spreadsheet does. A finger's long press stays the view's own.

## 0.4.0

App interface 25: a task's tab now has its private chat (`ctx.chat`), so the home page offers that chat's files there too.

## 0.3.0

App model v2 (App interface 24): `description` gives way to `subtitle` and `contributes.instructions`; the market page reads `store/` (about, screenshots, whats-new); README.md and this file are for the repository only.

## 0.2.11

- Its own page opens beside a chat at 480 px instead of half the window: the start page declares its width (`sideWidth`, App API 16). A deck or workbook opened in it is still the chat's peer, half and half.

## 0.2.10

- Hand selected places to an agent through the host dispatch sheet, or put them in the composer. Ask an agent for a file by making a blank file first and handing it over (App API 15).

## 0.2.9

- Gugu Office's own page is laid out as Office's start page: one bar at the top (the search, and 「新建」 with its menu of blank files), and the list below it, its head saying what it lists (本群 / 所有群, or which chat) and which kind it keeps. A chat with nothing yet, and a wide page, show the blank deck and workbook as cards to start from.

## 0.2.8

- Opened in a chat, Gugu Office's own page makes a blank deck (one empty 16:9 slide) or workbook (one empty sheet) in the chat's folder with 「新建演示稿 / 新建表格」 and opens it; the name says when it was made and never takes one already in the folder. It asks for `files:write` to put the file there.

## 0.2.7

- Opened in a chat (its panel), Gugu Office's own page is that chat's: it lists and searches the chat's decks, workbooks and markdown, and one tab switches to every chat (opened lately, and a search over all of them). A chat with none of the kind picked offers 「让 agent 做一份」: a draft in that chat's composer. Moved to another chat, the page follows it. Opened from the rail, it is as before.

## 0.2.6

- The skill also applies to an Office file received as a chat attachment (every attachment is a file of the chat's folder), shows a saved version in the chat with message_send_file `file`, and sends no converted copy beside it.

## 0.2.5

- A deck shows its first three slides as soon as they are drawn; the rest are drawn right after, instead of waiting for every slide before the deck appears.

## 0.2.4

- Declare desktop and phone support for the human interface (App API 12).

## 0.2.3

- Add promotional artwork as the first market image; preserve the existing screenshots.

## 0.2.2

- 更新 App 图标，将演示文稿放在前景。

## 0.2.1

市场上名字下面加一句副标题，产品页加三张真实使用截图；App 协议版本改为 8（只发给支持副标题的咕咕）。

## 0.2.0

- 咕咕办公有了自己的一页：电脑上从左栏或「App」打开，手机上从「App」页或群里的卡片打开。页面列出最近打开的文件和群，可以搜索所有群里的文件，默认包括演示稿、表格和 markdown。点 markdown 时，用群文件夹自己的编辑器打开。最近打开的记录在手机和电脑上是同一份(要咕咕 0.2.57 起)。

## 0.1.2

- 群文件夹里的演示稿和表格各有自己的图标，不再都画成咕咕办公的 App 图标(要咕咕 0.2.57 起)。

## 0.1.1

- 群文件夹里这份文件有了新版、改了名或被删了，页面当场跟上，不再整张列表重读一遍。
- 点一个 pill 打开的，就是那个 pill 指的那份文件和位置;在别的文件上不框，后点的那个说了算。
- 从正式版 0.2.54 升级上来的，手里是那一版带的咕咕办公(还没有表格);更新到这一版，就能在群文件夹里打开、改 .xlsx 了。

## 0.1.0

这是它在市场上的第一版：从市场装上的，可以卸载，有新版时在 App 页更新。

- 打开群文件夹里的演示稿（.pptx）和表格（.xlsx、.xlsm）；点选或框选要改的地方，作为 pill 交给 agent 去改，改好的是同一个文件的下一版。
- agent 用它自带的 skill `office` 读和改这些文件：演示稿一页页读、改文字和形状；表格读区域、写单元格，写回时把牵连到的公式重新算好。
- 代码现在在公开的 gugu-apps 仓库里(sources/office)。

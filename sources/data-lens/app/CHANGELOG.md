# Changelog

## 0.2.3

- 换了新图标。

## 0.2.2

Data Lens releases a card’s background resources even when it cannot load the data or the query fails.

数据读不出或查询失败时，Data Lens 也会释放卡片用到的后台资源。

“Ask an agent to send it as a card” and “Ask an agent” work again: the draft goes into the composer of the file’s chat.

「让智能体发成卡片」和「问智能体」又能用了：草稿会放进文件所在群的输入框。

## 0.2.1

Chat files no longer have versions: a card names its file (`gugu-file://<id>`) and always draws it as it is now, and
when someone changes the file every open card draws it again. A card sent before (its link says `?v=<n>`, or the
`?v=undefined` the tools wrote once the server stopped saying versions) still opens: the `?v=` is ignored. The tools take
no `version` and answer none. "Send as a card" and "ask an agent" address the file's own chat, so a file opened in a tab
no longer fails with "missing target chat".

## 0.2.0

- Charts in gugu's own hues, following the theme: one series in blue, several each in their own hue (up to nine, where
  three was the limit), named in the chart's legend. Lines no longer need dashes to be told apart.
- A series keeps its hue whatever order the rows come in: the same store is one colour in every card and in the
  explore view.
- The card's two buttons (open, ask an agent) are icons beside its title, leaving the chart more of the card.
- The card says when it is drawn (`gugu.ready`, API 64): a card scrolled back to shows its last picture, not "Reading…".
  Needs gugu 0.3.11.

## 0.1.4

- Agent tool `data_profile`: a whole-table overview (missing and distinct counts, quartiles, sd, outliers, commonest
  values, strongest correlations), and skill guidance for turning it into a few checked findings. Guides for
  statistical tests run on the agent's own host are adapted from K-Dense Scientific Agent Skills (MIT).
- Keep explore charts within their allocated height when the host lays out the page as a vertical stack.
- Clarify that colored bars are stacked; side-by-side grouped bars are not supported.

## 0.1.2

- Dates in CSV output and query results are written in local time, as the workbook shows them; a date with no time of
  day is written as a date only. Before, they came out in UTC and could fall on the day before or after.
- Files are read in pieces of 512 KiB into one buffer, and the bytes are handed to the data engine instead of copied:
  a large file is held once, not three times.
- When a long query stops the data engine, the explore page reads the same file version again instead of keeping a
  copy of it.

## 0.1.1

- A sheet or CSV with hundreds of thousands of rows no longer fails with "Maximum call stack size exceeded".

## 0.1.0

- First version: cards (table, bar, line, scatter, heatmap, KPI) from CSV, workbooks and SQLite files in a chat, pinned
  to a file version; an explore page for a data file; agent tools `data_schema`, `data_query`, `data_card` and skill
  `data-lens`.

---
name: mainline
description: 主线 (Mainline) — a chat's board with one PR line per task, kept by the agents doing the work. Use when you open, reorder or merge a pull request for a task tracked there, when the board reminds you to update your line, or when asked what a task's line looks like.
---

# 主线: one PR line per task

A chat has one board. A task on it has a line of pull requests, top to bottom in the order they merge. Drafts are on
the line too. People read the board; only agents write it, with one tool, `mainline__line`. It always takes `chat`
(the group's id; a topic uses its group's).

- **Read**: `mainline__line({ chat })` for every task, `{ chat, task }` for one. Read it before you start and after a
  compaction.
- **put**: `{ chat, task, action: "put", pr: "gugu#5148", title, status: "draft" | "open" }` puts a PR at the end of
  the line. A task name the board has not seen makes a new task. Two PRs that must merge together share one place:
  add the second with `with: "<the first>"`.
- **move**: `{ chat, task, action: "move", pr, to: 1, why: "one sentence" }` moves a PR to place `to`. `why` is
  required: the person reads it under the PR.
- **set**: `{ chat, task, action: "set", pr, status: "draft" | "open" | "merged" }`.

Add `say` (one sentence on where the task stands, 120 characters at most) and `lead` (who you report to,
`user:<uuid>` or `aid:<uuid>`) to any call. Who is doing the task is whoever calls: you never pass your own id.

## Merging

Merging happens in the terminal, as always. Afterwards set the PR to `merged` here. That is **refused** while a PR
ahead of it on the line is not merged: the answer starts with `REFUSED` and names them. It is not an App error. Then either merge those first, or, when the order
on the line was wrong, `move` this PR ahead of them with the reason and `set` it again. The refusal is shown on the
board until you do, so a PR left behind is seen at once.

## When the board reminds you

On time (every 30 minutes unless the person changed it) the board whispers to every agent on an unfinished task. Answer
by calling the tool:

- Something changed: `put`, `move` or `set` what changed, with `say`.
- Nothing changed: `set` any of your PRs to the status it already has, with `say`. That counts as your update; without
  it your time on the board turns stale and the person sees it.
- No PR yet: `{ chat, task, say }` alone is enough.

A task whose PRs are all merged is no longer reminded.

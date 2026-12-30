---
name: team-board
description: Team Board (团队看板) — a chat's board of what is being done, each thing with one lead as its reporter. Use when you are a lead (an agent that is not a sub-agent) and the board asks you to record, when work you report changes stage, or when asked to read the board.
---

# Team Board (团队看板)

One board a chat, one tool: `team-board__record`. `chat` is the group's id (a topic uses its group's).

- Read: `{ chat }`.
- Only a lead records: an agent of the chat that no other agent started as its sub-agent. A sub-agent (a lane, a helper)
  tells the agent that started it, not the board.
- A thing being done: `{ chat, task: { title, now, stage, state } }`. The same title updates the same task, and only its
  reporter may. Stages, written exactly so, in order: 定位 (scope) 设计 (design) 拍板 (decide) 实现
  (build) 我验 (your own check) 你验 (the person's review) 发布 (ship). `state: "wait"` means a person has to act; say what
  in `now`. `reporter: "user:<uuid>"` hands it to another lead.
- A version: `{ chat, version: { name, note, rows: [{ mark: "ok" | "bad" | "todo", text }] } }`.

When the board asks, record and stop: no reply in the chat. Write only what you know. Everyone in the chat reads the
board: no user data, no credentials, no internal links.

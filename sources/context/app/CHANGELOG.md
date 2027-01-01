## 0.6.1

On Gugu clients with Git Bash support, both finders recognize Windows drive paths. Codex stops looking for a repository at the drive root. Git Bash batches file statistics to reduce process startup time. When the client reports that Git for Windows is missing, Context shows installation guidance in the current language. Review and enable both updated scripts in Pipelines.

## 0.6.0

Choose which computers to check, distinguish absolute paths and profiles, and keep active work folders together without removing historical results. Recognize additional Claude user profiles after approval.

## 0.5.8

- New icon.

## 0.5.7

The Codex finder reads only the first 2 KB of each session file (one `head -c 2048` over all of them) to find the folder it started in. That first line is about 20 KB of instructions with the folder within its first few hundred bytes, and `grep` read every whole line: on a machine with about 10,000 sessions a cold first run took up to 19 s alone, against the host's 20 s limit. Now it takes 6 to 10 s cold, 2.6 s warm, with the same rows.

A script that did not finish (stopped at the host's 20 s or 4 MB limit, exited with an error, or its machine unreachable) is said above the folders, with Try again: before, the Pipelines card said so, but the folders page only lacked that script's folders, as if there were none. When an earlier run of it found something, that is still shown and the note says when.

## 0.5.6

The Codex finder no longer prints the newest session of every folder. `stats.sh` looks for Claude's token counts in such a row and, finding none in a Codex session, read every session file to its end: on a machine with about 10,000 Codex sessions the script ran past the host's 20 s limit and was stopped, so no Codex folder was shown. Each folder a Codex session started in that is still there is now a row of its own, naming itself as its folder (`stats.sh` passes the third column on for a folder too); the sessions of the last 7 days still count for theirs. The same machine now runs the Codex script in about 6 s. The changed scripts wait to be enabled again.

## 0.5.5

Folders where only Codex ran now have a row. The Codex finder also reads the homes Gugu runs Codex with (`~/.gugu*/agent-homes/codex/.codex`, and a gugu server's `~/.gugu-server*/account/home/agent-homes/codex/.codex`), like the Claude Code finder since 0.5.1. Both finders also read `$GUGU_HOME/agent-homes/…`: the desktop hands the scripts it runs its environment, and a desktop started with a profile of its own (`--user-data-dir`) or a `GUGU_HOME` of the person's keeps the agent homes there. The Codex finder prints every session with the folder it started in: the sessions of the last 7 days, and the newest session of every folder. Codex keeps that folder inside the session file, not in its path, so a finder may print it as a third column and `stats.sh` passes it on as an eighth; the page counts such a session for its folder, and shows a folder's Codex global rules only from the homes its sessions were recorded in. Both changed scripts wait to be enabled again.

## 0.5.4

On App interface 85. Fix hands the item to gugu's sheet with the agent that checked the folder (the finding's `by`) already ticked, through `gugu.dispatch(…, { preselect })`; the person may still pick another. A finding with no checker recorded passes none, and the sheet opens as before.

## 0.5.3

On App interface 84. A folder's findings are kept on the machine the folder is on, whatever machine the agent runs on, and the page reads every machine's. The words the page hands an agent give it the item, the folder's device and path (`device:<id> <folder>`; an ssh name's folder is this computer's device). `findings_save` and `read` take that item and hand the save or the read to `keep` / `kept` on the item's machine with `gugu.callProgram(…, { device })` (a program has it from interface 84); on the same machine that call is answered here. `keep` and `kept` are for pages only (`_meta.ui.visibility: ['app']`): no agent names a machine, and the page asks each device's `kept` and shows its findings under that machine's row. A device without Context, or offline, says so instead of "Not checked yet". `read` no longer lists findings without an item.

## 0.5.1

A folder is one row per machine: the key was the path with the home directory written as `~`, so `~` (or `~/work`) on this computer and on another machine became one row, with their sessions and memory added together and "have an agent read it" pointed at only one of them. The key is now the machine and the path.

The Claude Code finder also reads the config dirs Gugu runs Claude with (`~/.gugu*/agent-homes/claude/.claude`, and a gugu server's `~/.gugu-server*/account/home/agent-homes/claude/.claude`); before, sessions Gugu started were not counted. The changed script waits to be enabled again.

## 0.5.0

Rewritten on App interface 82. Readings come from pipelines: one bash finder script per kind of agent (`finders/claude-code.sh`, `finders/codex.sh`, and those an agent saves), each printing `kind<TAB>path`, with the counting joined after it from `finders/stats.sh`. The page hands the joined text to the host (`gugu.approveScripts`, `gugu.runScript`), which runs it with `bash -s` on this computer, on another gugu device or on an ssh-config name, and only when the person has enabled that exact text. Nothing runs when the page opens.

The health score, the 21 rules, the repairs with previews and the Settings tab are gone, with `lib/` and `turns.js`. Old rules a newer one overrides, memory nobody opened and pairs that repeat or contradict are found by an agent the person dispatches from a folder's page and kept through the `findings_save` tool; `snapshot` copies files before an agent changes them. Earlier `snapshots/` in the data folder are left as they are.

Not on Windows: a script needs bash, here or on the machine it is sent to.

## 0.4.1

English: the page, its rule titles and explanations, previews, errors and the prompts copied for an agent follow the client's language, Chinese for a Chinese client and English for any other, and switch when the client's language changes. The page passes its language to each program call; an agent's call without one still gets Chinese.

## 0.4.0

App interface 25: the machine it follows is `ctx.workspace.deviceId` (was `ctx.session.deviceId`).

## 0.3.0

App model v2 (App interface 24): `description` gives way to `subtitle` and `contributes.instructions`; the market page reads `store/` (about, screenshots, whats-new); README.md and this file are for the repository only.

## 0.2.1

- 市场截图换成 0.2 界面的客户端实拍。

## 0.2.0

- 项目改为紧凑列表与总览，保留像素头像和十格条，统一详情与诊断样式。

## 0.1.1

- Answer within the host's request timeout on busy or remote computers: reading stops at a time budget, resumes on the next call and shows progress.
- Keep the last results on screen with the time they were calculated; recalculate on 「重新计算」 or the first open, updating each machine in place.
- Read the host task index to completion and count each untrusted nested instruction load once.

## 0.1.0

- Add project context discovery, deterministic diagnostics and reviewed repairs for Claude and Codex.
- Show activity, health and loading capacity in a shared pixel-card design with host light and dark tokens.
- Read task history through the host API and provide prompts for semantic checks without spawning agents.

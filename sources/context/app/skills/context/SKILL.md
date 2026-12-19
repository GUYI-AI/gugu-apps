---
name: context
description: Work with the Context App - write a finder script for one kind of agent, or read a folder's rules and memory to find what is replaced, unused, duplicated or contradictory. Use when asked to check context, clean up memory, or add an agent kind to Context.
---

# Context

Context shows what a new session starts with: the rules and memory indexes it reads, how full they are, and how many tokens the first answer of a new session already holds. The counting is done by finder scripts the person runs from the page. You do two things: write those scripts, and read content to judge it. Start with `context__read`.

## A finder script

One per kind of agent (Claude Code and Codex come with the App). Save it with `context__script_save`.

- bash, portable to macOS (BSD tools, bash 3.2): no `find -printf`, no `xargs -r`, no `sed` `\t`.
- Print one `kind<TAB>path` per line, nothing else. Kinds: `global-rule`, `folder-rule`, `memory-index`, `session`, `latest-session`; another kind is shown as you wrote it.
- Find files only. Do not count, read content into the output, or judge: Context joins its own counting after your script.
- Never write `ssh`, a host, a tunnel or a key. Where it runs is the person's pick on the page.
- Finish in a few seconds on a machine with hundreds of folders: list once and filter, do not start a process per folder. With no such agent on the machine it prints nothing and exits 0 (guard empty input before `xargs`).
- It runs only after the person reads it and enables it. A change waits again, so say what you changed.

## Reading a folder's memory

Asked to check a folder: the person's words give its item (`device:… /path/of/the/folder`); pass it to `context__findings_save` and `context__read` exactly as given, and Context keeps the findings on the folder's machine. Call `context__findings_save` with `status: "checking"` and a `step` as you go, then `"done"` with the items. Read every rule file the folder starts with and its whole memory, not only the index. Search the session records for memory file names to learn what was opened; do not read the records through.

Three kinds:
- `replaced`: an old rule a newer one overrides, whether or not the newer one says so, or one marked withdrawn that still has an index line.
- `unused`: memory no session opened in 30 days. Not opened is not useless: keep what is still a rule, and say which.
- `same`: two that say one thing, or two that contradict (a memory against a rule file counts).

Each item names where the original text is (file, date, a short quote from each source), why it counts, and how to fix it. Change nothing while checking.

## Fixing

Only what the person pressed Fix on. First `context__snapshot` the files you will change, then change them, then read the findings with the item (`context__read`) and save them again with that item's `state: "fixed"` and the snapshot folder. Move memory files into `archive/` rather than deleting them. A file you may not edit on this machine (a generated rules file): tell whoever owns its source and say so in the item instead of editing it.

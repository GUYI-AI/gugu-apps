# Changelog

## 0.4.7

- Use the task workspace supplied by Gugu (`gugu/workspaceRoot`) for browser file paths. Without a workspace, files remain limited to the task output folder.

## 0.4.6

- Verify the bounded Chrome archive before extraction. Report chunked transfers and retries, reject unsupported Windows architectures and check the installation receipt and executable on reuse. Publish lock ownership atomically and report directory read failures. Browser tools are unchanged.

## 0.4.5

- `program/lib/install-browser.mjs`: the installer Gugu runs to set up its standalone browser engine (`info`, `install --dir`, `remove --dir`; one JSON object per stdout line). It installs the Chrome for Testing build of the bundled playwright-core through Playwright's own download child, from the npmmirror copy first and Playwright's address second, and keeps it only if the archive matches the sha256 and size pinned from the official download. An installed Chrome is kept (`alreadyInstalled`, no download); `remove` first to repair one. One install or remove at a time per folder (`busy` otherwise), and the host stops every Chrome it started from the folder before `remove`. Agents' tools are unchanged; the program and the installer share one bundled chunk.

## 0.4.4

- Every tool takes an optional `tab_id`: a browser tab of this task as `session_list_tabs` lists it. Browser Use hands its current page back (it stays open) and borrows that tab through `gugu.pages.acquire({ tab })` (App interface 79). This is how an agent follows a page a site opened in a new tab. On an older Gugu a `tab_id` is refused with a reason; without one nothing changes.

## 0.4.3

- `browser_close` closes the task's page (its tab) through `lease.close({ page: true })` (App interface 78). On an older Gugu it is refused with a reason instead of reporting success.

## 0.4.0 (unreleased)

- The App runs its own browser program (App interface 36): Playwright MCP drives the task's page through a host lease of that one page, instead of a Gugu-provided host program (GUYI-AI/gugu#1607).
- Tools that reach beyond the page stay withheld (`browser_run_code_unsafe`, `browser_tabs`); `browser_close` keeps the person's page open.
- Files an agent names for upload, snapshots or screenshots stay inside the task's working folder or this App's own folder for the task.

## 0.3.0

App interface 25: nothing else changes.

## 0.2.0

App model v2 (App interface 24): `description` gives way to `subtitle` and `contributes.instructions`; the market page reads `store/` (about, screenshots, whats-new); README.md and this file are for the repository only.

## 0.1.5

- Declare desktop support for the human interface (App API 12).

## 0.1.4

- Add promotional artwork as the first market image; preserve the existing screenshots.

## 0.1.3

市场上名字下面加一句副标题，产品页加三张真实使用截图；App 协议版本改为 8（只发给支持副标题的咕咕）。

## 0.1.2

换用轻透玻璃质感图标，保留渐变、高光与折射层次。

## 0.1.1

增加正式 App 图标：蓝色浏览器窗口与指针。

## 0.1.0

首次发布：会话浏览器操作、统一配置与状态页、人工停止和恢复。

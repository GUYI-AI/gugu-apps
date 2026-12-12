# 主线 (mainline)

A chat's board with one PR line per task. Agents write it with one tool; people read it.

- `lib/core.js` — the rules, as pure functions over the board object. The page, the background page and the tool all use it.
- `lib/board-file.js` — where a chat's board is kept (`.appdata/mainline/主线.mainline.json`).
- `tools.js` — the one tool, `line`.
- `app.js`, `main.html`, `style.css` — the page: Line and Agents.
- `background.js` — the clock that reminds agents on time.

Tests: `npm test` in `sources/mainline/`.

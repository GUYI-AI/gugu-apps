# 大汗 (khan)

A fleet board and wake rules for all of a person's agents, on every computer.

- **Board** (the App's tab): every agent from `listAgents({ report: true })`, with its status as gugu draws it
  (`presentation`), grouped and filtered by the rules file; machines that could not be read are listed.
- **Wake rules**: a chat text file, one statement a line, conditions in the folder-rules CEL subset. An agent hands the
  file to `khan__watch`; the App's background page, which gugu starts with itself, keeps it open (an edit applies at the
  next 10-second beat) and sends hits to that agent with `dispatch`, across gugu restarts. On a server the background
  page needs Chrome or Chromium (on `PATH`, or `GUGU_APP_BROWSER_CHROME`). Each rule has `after`, `every` and `max`,
  so a lane in the same state is not told twice inside `every` and never more than `max` times.

```
wake after 2m every 15m max 3 if state == "needs_user" : "车道在等人批准或回答"
wake where parent == "总管" if count.running < 3 : "跑着的车道不到 3 条"
hide if state == "idle" && idle_minutes > 120
```

The rules tab lists every variable. Needs gugu with App API 75 (programs read `listAgents`).

## Develop

`src/` is the source, `app/` is what installs (`npm run build` writes `app/main.js`, `app/background.js` and
`app/tools.js`); `npm test` runs the rule engine's tests. `app/LICENSE-cel-js` is the licence of the bundled `@marcbachmann/cel-js`.

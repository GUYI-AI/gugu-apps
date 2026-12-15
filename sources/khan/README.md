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

## Individual watches

Call `khan__follow({target, to?, level?, stuck_minutes?})` as the requesting agent. Addresses accept `user:`, `aid:`
and `session:`. The default receiver is the requester. Use `trouble` (error, gone or stuck), `needs_you` (also waiting)
or `everything` (also completed). Only status is delivered. Khan never reads chat history.
`khan__watching` lists your watches. The requester or receiver can use `khan__unwatch({id})`. The person can
also cancel from the Watches tab. A new request with the same three agents updates the original subscription.

In Radar 0.4.4 or newer, use **Watching → Export watches** on the original computer. Copy the private JSON, switch
Radar off to avoid double delivery and keep it installed. In Khan, open **关注 → 从雷达导入**, paste and confirm.
Bring all three agents online before importing. Khan validates the entire snapshot before saving. Entries already
present keep their current settings. The transfer does not include reminder logs or alter fleet rules. To roll back,
cancel the imported watches in Khan before switching Radar on again. Uninstalling Radar deletes its own data.

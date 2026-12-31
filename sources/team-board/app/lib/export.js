// The board as one HTML page that needs nothing: no script, no gugu, nothing fetched. It is what was on the board at
// the moment of the export, for someone who does not have it.
import { STAGES, inReadingOrder } from './core.js'

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c])

const CSS = `:root{color-scheme:light dark;--bg:#fff;--fg:#1c1d20;--muted:#636468;--line:#e4e4e6;--blue:#2563c9;--orange:#e8922f;--green:#1d7a48;--red:#d23c3c}
@media(prefers-color-scheme:dark){:root{--bg:#18181a;--fg:#ececee;--muted:#a5a6ab;--line:#333337;--blue:#6ea3f7;--green:#5cc48c}}
body{max-width:860px;margin:0 auto;padding:20px 16px;background:var(--bg);color:var(--fg);font:14px/1.5 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}
h1{font-size:20px;margin:0}h2{font-size:16px;margin:28px 0 4px}small{color:var(--muted)}
.task{border-bottom:1px solid var(--line);padding:10px 0}.task summary{cursor:pointer;list-style:none}.task summary::-webkit-details-marker{display:none}
.head b::before{content:'▸ ';color:var(--muted)}.task[open] .head b::before{content:'▾ '}
.head{display:flex;flex-wrap:wrap;gap:4px 16px;justify-content:space-between;align-items:center}
.steps{display:inline-flex;gap:8px;align-items:center}
.steps i{width:8px;height:8px;border-radius:50%;background:var(--muted)}
.steps .n{background:none;border:1px solid var(--line)}.steps .x{background:var(--red)}
.steps .s{background:repeating-linear-gradient(45deg,var(--muted) 0 1px,transparent 1px 3px)}
.steps .cur{width:14px;height:14px}.cur.doing{background:var(--blue)}.cur.wait{background:var(--orange)}.cur.done{background:var(--green)}
.log{margin:8px 0 0;padding-left:16px;color:var(--muted);font-size:12px}
.done>summary{cursor:pointer;font-size:16px;font-weight:600;margin:28px 0 4px}
li.ok::marker{content:'✓ ';color:var(--green)}li.bad::marker{content:'✗ ';color:var(--red)}li.todo::marker{content:'○ ';color:var(--orange)}`

/** `t` is the App's words, `nameOf` a member's name, `chat` the group's. */
export function exportPage(board, { t, nameOf, chat, now }) {
  const format = new Intl.DateTimeFormat(t.lang, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' })
  const short = new Intl.DateTimeFormat(t.lang, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const when = (iso) => (iso ? short.format(new Date(iso)) : t.never)
  const tasks = inReadingOrder(Object.values(board.tasks ?? {}), now)
  const dot = (task, stage, k) => {
    const at = STAGES.indexOf(task.stage)
    const kind = k === at ? `cur ${task.state}` : task.back?.includes(stage) ? 'x' : task.skipped?.includes(stage) ? 's' : k < at ? '' : 'n'
    return `<i class="${esc(kind)}" title="${esc(t.stages[stage])}"></i>`
  }
  const row = (task) => `<details class="task"><summary><span class="head"><b>${esc(task.title)}</b><span><span class="steps">${STAGES.map((s, k) => dot(task, s, k)).join('')}</span> <small>${esc(t.stages[task.stage])} · ${esc(t.states[task.state])}</small></span></span>
<small>${esc(t.reporter)} ${esc(nameOf(task.reporter))} · ${esc(when(task.at))}</small><br>${esc(task.now)}</summary>
<div class="log">${(task.log ?? []).map((entry) => `<div>${esc(when(entry.at))} ${esc(entry.text)}</div>`).join('')}</div></details>`
  const of = (state) => tasks.filter((task) => task.state === state)
  const open = ['wait', 'doing'].map((state) => `<h2>${esc(t.states[state])} <small>${of(state).length}</small></h2>${of(state).map(row).join('\n')}`).join('\n')
  const done = `<details class="done"><summary>${esc(t.states.done)} <small>${of('done').length}</small></summary>${of('done').map(row).join('\n')}</details>`
  const versions = Object.entries(board.versions ?? {}).sort(([, a], [, b]) => b.at.localeCompare(a.at))
  const shipped = versions.length ? `<h2>${esc(t.versions)}</h2>${versions.map(([name, v]) => `<p><b>${esc(name)}</b> <small>${esc(v.note)}</small></p><ul>${v.rows.map((r) => `<li class="${esc(r.mark)}">${esc(r.text)}</li>`).join('')}</ul>`).join('\n')}` : ''
  const title = chat ? `${t.app} · ${chat}` : t.app
  return `<!doctype html>
<html lang="${esc(t.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head>
<body><h1>${esc(title)}</h1><small>${esc(t.exportedAt(format.format(new Date(now))))}</small>
${open}
${done}
${shipped}
</body></html>
`
}

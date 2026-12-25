// Merge, asked once more: what the card just re-read (head, checks, approvals), the account it merges as, the method.
// The merge names that head (`sha`): if anyone pushed since, GitHub refuses (409) and the card reads again.
import { githubProblem } from './lib/pr.js'
import { API, HEADERS, SITE } from './lib/github.js'
import { h } from './lib/dom.js'
import { setLocale, t } from './lib/words.js'

const g = window.gugu
const ctx = await g.getContext()
const { data } = ctx.modal ?? {}
setLocale(ctx.locale)
const root = document.getElementById('dlg')
const say = h('p', { role: 'status', class: 'muted', text: t().mergeNote })
const method = h('select', {}, ...(data?.methods ?? []).map((m) => h('option', { value: m.value, text: m.label })))
const cancel = h('button', { onclick: () => g.modal.close(null) }, t().cancel)
const go = h('button', { class: 'primary', onclick: () => merge() }, h('gugu-icon', { name: 'git-merge' }), t().confirmMerge)

async function merge() {
  go.disabled = cancel.disabled = true
  say.className = 'muted'
  say.textContent = t().merging
  try {
    const answer = await g.credentials.write(SITE, 'PUT', `${API}/repos/${data.repo}/pulls/${data.number}/merge`, { sha: data.head, merge_method: method.value }, { headers: HEADERS })
    // A page an agent works gets `null`: the host did not merge, the person has to.
    if (answer === null) { say.textContent = t().personMerges; go.disabled = cancel.disabled = false; return }
    const { status, data: body } = answer
    if (status === 200 && body?.merged) {
      await g.writeData('merge-method.json', JSON.stringify({ method: method.value })).catch((error) => g.reportError(t().methodNotKept(error.message)))
      return g.modal.close({ notice: t().mergedAt(String(body.sha ?? '').slice(0, 7)) })
    }
    if (status === 409) return g.modal.close({ notice: githubProblem(409, body) })
    say.className = 'bad'
    say.setAttribute('role', 'alert')
    say.textContent = githubProblem(status, body)
  } catch (error) {
    say.className = 'bad'
    say.setAttribute('role', 'alert')
    say.textContent = error.message
  }
  cancel.disabled = false
}

if (!data?.repo) root.replaceChildren(h('p', { role: 'alert', text: t().fromCard }))
else {
  root.replaceChildren(
    h('p', { text: data.title }),
    // The full repository, PR and head: the card's data is whatever its sender wrote, so the person sees exactly what merges.
    h('dl', { class: 'kv' },
      h('dt', { text: 'PR' }), h('dd', {}, h('code', { text: `${data.repo}#${data.number}` })),
      h('dt', { text: t().mergeInto }), h('dd', { text: data.base }),
      h('dt', { text: 'head' }), h('dd', {}, h('code', { text: String(data.head) }), t().checkedNow),
      h('dt', { text: t().checks }), h('dd', { class: data.tone, text: data.line }),
      h('dt', { text: t().account }), h('dd', { text: t().yourGithub(data.login) })),
    h('label', {}, t().method, method),
    say,
    h('div', { class: 'confirm-actions' }, cancel, go))
}

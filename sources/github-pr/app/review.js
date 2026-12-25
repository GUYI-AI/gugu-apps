// GitHub's review, as its own page offers it: approve, request changes or comment, with a summary (GitHub requires one
// unless approving). It names the head the card just re-read (`commit_id`), so the verdict is on what the person saw.
import { githubProblem } from './lib/pr.js'
import { API, HEADERS, SITE } from './lib/github.js'
import { h } from './lib/dom.js'
import { setLocale, t } from './lib/words.js'

const g = window.gugu
const ctx = await g.getContext()
const { data } = ctx.modal ?? {}
setLocale(ctx.locale)
const root = document.getElementById('dlg')
const EVENTS = [['APPROVE', t().approve, t().approveHelp], ['REQUEST_CHANGES', t().requestChanges, t().requestChangesHelp], ['COMMENT', t().comment, t().commentHelp]]
const say = h('p', { role: 'status', class: 'muted' })
const body = h('textarea', { rows: 4, 'aria-label': t().summary, placeholder: t().summaryHint })
const choices = EVENTS.map(([value, label, help], index) => h('label', { class: 'choice' },
  h('input', { type: 'radio', name: 'event', value, ...(index === 0 ? { checked: '' } : {}) }), h('strong', { text: label }), h('small', { class: 'muted', text: ` ${help}` })))
const cancel = h('button', { onclick: () => g.modal.close(null) }, t().cancel)
const go = h('button', { class: 'primary', onclick: () => submit() }, h('gugu-icon', { name: 'circle-check' }), t().submitReview)
const picked = () => root.querySelector('input[name=event]:checked')?.value ?? 'APPROVE'

function fail(text) {
  say.className = 'bad'
  say.setAttribute('role', 'alert')
  say.textContent = text
  go.disabled = cancel.disabled = false
}

async function submit() {
  const event = picked()
  const text = body.value.trim()
  if (event !== 'APPROVE' && !text) return fail(event === 'COMMENT' ? t().commentEmpty : t().requestEmpty)
  go.disabled = cancel.disabled = true
  say.className = 'muted'
  say.textContent = t().submitting
  try {
    const answer = await g.credentials.write(SITE, 'POST', `${API}/repos/${data.repo}/pulls/${data.number}/reviews`,
      { commit_id: data.head, event, ...(text ? { body: text } : {}) }, { headers: HEADERS })
    // A page an agent works gets `null`: the host did not send it, the person has to.
    if (answer === null) return fail(t().personReviews)
    const { status, data: reply } = answer
    if (status === 200) return g.modal.close({ notice: { APPROVE: t().approved, REQUEST_CHANGES: t().requested, COMMENT: t().commented }[event] + ` · ${data.head.slice(0, 7)}` })
    fail(githubProblem(status, reply))
  } catch (error) { fail(error.message) }
}

if (!data?.repo) root.replaceChildren(h('p', { role: 'alert', text: t().fromCard }))
else {
  root.replaceChildren(
    h('p', { text: data.title }),
    h('dl', { class: 'kv' },
      h('dt', { text: 'PR' }), h('dd', {}, h('code', { text: `${data.repo}#${data.number}` })),
      h('dt', { text: 'head' }), h('dd', {}, h('code', { text: String(data.head) }), t().checkedNow),
      h('dt', { text: t().account }), h('dd', { text: t().yourGithub(data.login) + (data.mine === 'APPROVED' ? t().approvedBefore : data.mine === 'CHANGES_REQUESTED' ? t().requestedBefore : '') })),
    h('div', { class: 'choices' }, ...choices),
    body,
    say,
    h('div', { class: 'confirm-actions' }, cancel, go))
}

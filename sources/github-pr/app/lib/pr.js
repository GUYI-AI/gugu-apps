// What a PR card says, from what GitHub answered: no host needed, so it is tested alone (test/pr.test.mjs).
import { t } from './words.js'

// GitHub's own name rules: an owner is 1-39 letters, digits or single hyphens; a repository name is letters, digits, `.`, `_`, `-`.
const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/
const REF = /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/)?([^/\s#]+\/[^/\s#]+?)(?:\/pull\/|\/pulls\/|#)(\d+)(?:[/?#].*)?$/

/**
 * The card's data, sent by whoever sent the card: untrusted. `repo` and `number` only locate the PR; `title` is shown only
 * where GitHub cannot be read (a phone), as plain text. Any repository: what the person's credential can read, the card
 * shows; a merge still needs the person's own click on a dialog naming the repository, PR and head (confirm.js).
 * No data at all (the App opened as a tab, not from a card) is not an error: `{ none: true }`, and the card asks for a PR.
 */
export function parseTarget(data) {
  if (data === undefined || data === null) return { none: true }
  const repo = typeof data.repo === 'string' ? data.repo.trim() : ''
  const number = Number(data.number)
  if (!repo) return { error: t().noRepo }
  if (!REPO.test(repo) || repo.endsWith('/.') || repo.endsWith('/..')) return { error: t().badRepo(repo.slice(0, 120)) }
  if (!Number.isInteger(number) || number < 1 || number > 99_999_999) return { error: t().badNumber(String(data.number ?? '').slice(0, 20)) }
  const title = typeof data.title === 'string' ? data.title.slice(0, 300) : ''
  return { repo, number, title, url: `https://github.com/${repo}/pull/${number}` }
}

/** What a person pastes: a PR link (`https://github.com/owner/repo/pull/12`) or `owner/repo#12`. */
export function parseRef(text) {
  const match = REF.exec(String(text ?? '').trim())
  if (!match) return { error: t().badRef }
  return parseTarget({ repo: match[1], number: match[2] })
}

const FAILED = new Set(['failure', 'timed_out', 'cancelled', 'action_required', 'startup_failure', 'stale'])

/**
 * Each reviewer's verdict as GitHub counts it: their latest approval or change request (a comment changes nothing, a
 * dismissed review clears it), the author's own aside. `stale`: given on an earlier head than `head` (a repository that
 * dismisses stale approvals no longer counts it).
 */
export function verdicts(reviews, author, head) {
  const latest = new Map()
  for (const review of reviews ?? []) {
    const login = review?.user?.login
    if (!login || login === author || !['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)) continue
    if (review.state === 'DISMISSED') latest.delete(login)
    else latest.set(login, { login, state: review.state, stale: !!head && !!review.commit_id && review.commit_id !== head })
  }
  return [...latest.values()]
}

/**
 * What the person reading may do: review (approve / request changes) unless they wrote the PR or it is merged or closed,
 * GitHub's own rule; `mine` their standing verdict; `asked` GitHub requested their review.
 */
export function viewerReview({ pr, reviews }, viewer) {
  const open = pr.state === 'open' && !pr.merged
  const mine = verdicts(reviews, pr.user?.login, pr.head?.sha).find((verdict) => verdict.login === viewer) ?? null
  return {
    canReview: !!viewer && open && viewer !== pr.user?.login,
    mine,
    asked: !!viewer && open && (pr.requested_reviewers ?? []).some((user) => user?.login === viewer),
  }
}

function reviewLine(list) {
  const approved = list.filter((verdict) => verdict.state === 'APPROVED')
  const stale = approved.filter((verdict) => verdict.stale).length
  const changes = list.filter((verdict) => verdict.state === 'CHANGES_REQUESTED')
  const parts = []
  if (changes.length) parts.push(t().requestedBy(changes.slice(0, 2).map((verdict) => verdict.login), changes.length))
  parts.push(t().approvals(approved.length, stale))
  return { line: parts.join(' · '), approved: approved.length, changes: changes.length }
}

/**
 * One of: merged, closed, draft, conflict, behind, computing, running, red, blocked, green.
 * `line` is the status row, `tone` its colour (ok / bad / wait / done), `reason` why merge is off (null: it is on).
 */
export function cardState({ pr, checks, reviews }) {
  const author = pr.user?.login
  const runs = checks?.check_runs ?? []
  const failed = runs.filter((run) => run.status === 'completed' && FAILED.has(run.conclusion))
  const running = runs.filter((run) => run.status !== 'completed')
  const review = reviewLine(verdicts(reviews, author, pr.head?.sha))
  const approved = review.approved
  const total = runs.length
  const names = (list) => t().names(list.slice(0, 3).map((run) => run.name), list.length)
  const passed = t().passed(total)
  const approvedLine = review.line
  if (pr.merged) {
    return { kind: 'merged', tone: 'done', reason: null, merge: false,
      line: `${t().mergedBy(pr.merged_by?.login ?? '?', pr.base?.ref)} · ${String(pr.merge_commit_sha ?? '').slice(0, 7)}`, at: pr.merged_at }
  }
  if (pr.state === 'closed') return { kind: 'closed', tone: 'bad', reason: null, merge: false, line: t().closedUnmerged }
  if (pr.draft) return { kind: 'draft', tone: 'wait', reason: t().draft, merge: true, line: t().draftLine }
  if (pr.mergeable === false || pr.mergeable_state === 'dirty') {
    return { kind: 'conflict', tone: 'bad', reason: t().conflict, merge: true, line: t().conflictLine(pr.base?.ref) }
  }
  if (running.length) {
    return { kind: 'running', tone: 'wait', reason: t().waitChecks, merge: true, line: t().runningLine(total - running.length, total, names(running)) }
  }
  // Any red check stops the merge, required or not: GitHub calls a PR with only optional failures `unstable` and lets it
  // merge, but a red check is a reason to look first (the merge rule this App serves).
  if (failed.length) return { kind: 'red', tone: 'bad', reason: t().checksFailed, merge: true, line: t().failedLine(failed.length, names(failed)) }
  if (pr.mergeable === null || pr.mergeable === undefined || pr.mergeable_state === 'unknown') {
    return { kind: 'computing', tone: 'wait', reason: t().computing, merge: true, line: t().computingLine }
  }
  if (pr.mergeable_state === 'behind') {
    return { kind: 'behind', tone: 'wait', reason: t().behind(pr.base?.ref), merge: true, line: t().behindLine(pr.base?.ref) }
  }
  if (pr.mergeable_state === 'blocked') {
    if (review.changes) return { kind: 'blocked', tone: 'bad', reason: t().changesRequested, merge: true, line: `${passed} · ${approvedLine}` }
    return { kind: 'blocked', tone: 'wait', reason: approved ? t().protection : t().waitApproval, merge: true,
      line: approved ? `${passed} · ${approvedLine} · ${t().protectionLine}` : `${passed} · ${t().approvalLine}` }
  }
  return { kind: 'green', tone: 'ok', reason: null, merge: true, line: `${passed} · ${approvedLine}` }
}

/** GitHub's word for a refused read or merge, said plainly. */
export function githubProblem(status, data) {
  const message = typeof data?.message === 'string' ? data.message : ''
  if (status === 401) return t().badCredential
  if (status === 404) return t().notFound
  if (status === 403 && /rate limit/i.test(message)) return t().rateLimit
  if (status === 403 && /OAuth App access restrictions/i.test(message)) return t().orgRestricts
  if (status === 409) return t().pushed
  // A refused review says why in `errors` (`Can not approve your own pull request`): GitHub's words, not a guess.
  if (status === 422) return t().refused([message, ...(data?.errors ?? []).map((error) => typeof error === 'string' ? error : error?.message)].filter(Boolean).join(' · '))
  if (status === 405) return t().mergeRefused(message)
  return t().answered(status, message)
}

/** The merge methods the repository allows, the person's last one first when it is allowed. */
export function mergeMethods(repo, last) {
  const all = [
    ['merge', repo?.allow_merge_commit],
    ['squash', repo?.allow_squash_merge],
    ['rebase', repo?.allow_rebase_merge],
  ].filter(([, allowed]) => allowed !== false).map(([value]) => ({ value, label: t().methods[value] }))
  const index = all.findIndex((method) => method.value === last)
  return index > 0 ? [all[index], ...all.slice(0, index), ...all.slice(index + 1)] : all
}

/** A PR's state in one word, as the card's head row and the list say it. */
export function prState(pr) {
  return pr.merged || pr.merged_at ? 'merged' : pr.state === 'closed' ? 'closed' : pr.draft ? 'draft' : 'open'
}

const PR_LINK = /https?:\/\/(?:www\.)?github\.com\/([^/\s#?)\]>"'`]+\/[^/\s#?)\]>"'`]+)\/pull\/(\d+)/g

/**
 * The PRs a chat has seen, from its messages (`gugu.messages`, newest first): each PR card this App drew, and each PR link
 * written in a message. One row per PR, at its latest mention: `{ repo, number, title, url, message, sender, at }`.
 * A card's `title` is the sender's words; a link brings none. Anything that is not a PR is left out, never an error.
 */
export function prsInMessages(messages) {
  const found = new Map()
  const add = (target, message) => {
    if (target.error || target.none) return
    const key = `${target.repo.toLowerCase()}#${target.number}`
    const kept = found.get(key)
    if (kept) { if (!kept.title && target.title) kept.title = target.title; return }
    found.set(key, { ...target, message: message.id, sender: message.sender?.name ?? '', at: message.createdAt })
  }
  for (const message of messages ?? []) {
    if (message?.contentType === 'widget') {
      let card = null
      try { card = JSON.parse(message.text) } catch { /* a card this reader cannot parse is no PR */ }
      if (card?.app === 'github-pr' && card.view === 'pr') add(parseTarget(card.data ?? {}), message)
      continue
    }
    for (const [, repo, number] of String(message?.text ?? '').matchAll(PR_LINK)) add(parseTarget({ repo, number }), message)
  }
  return [...found.values()]
}

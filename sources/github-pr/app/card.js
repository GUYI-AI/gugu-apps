// The PR card in a chat message (a widget, 202 px high). Reads GitHub once when it opens and once before a merge (and when
// the person presses refresh); never on a timer. Opened as a chat's tab (its side panel), it lists the PRs that chat has
// seen and opens one as this same card; elsewhere a tab asks for a PR.
import { cardState, mergeMethods, parseRef, parseTarget, prState, prsInMessages, viewerReview } from './lib/pr.js'
import { forgetViewer, hasGithub, read, readPr, viewerLogin } from './lib/github.js'
import { h } from './lib/dom.js'

const g = window.gugu
const ctx = await g.getContext()
const root = document.getElementById('pr')
let target = parseTarget(ctx.widget?.data)
const fromTab = !!target.none
// A tab is a whole page, not a 202 px card: the card's rows stay together at the top (card.css `.pr.tab`).
if (fromTab) root.classList.add('tab')
// A chat's tab lists that chat's PRs (`gugu.messages`, chat:read); a card opened from the list comes back to it.
const inChat = fromTab && !!ctx.chat && typeof g.messages?.search === 'function'
const byAgent = ctx.operator?.kind === 'agent'
let busy = false
let notice = ''
let ready = false
const readyOnce = () => { if (!ready) { ready = true; g.ready() } }

const icon = (name, props = {}) => h('gugu-icon', { name, ...props })
const button = (label, props = {}, ...children) => h('button', props, ...children, ...(label ? [label] : []))

/** In a tab: back to the chat's list, or (no chat) ask for another PR. */
const another = () => inChat ? button('全部 PR', { onclick: () => drawList() }, icon('chevron-left')) : button('换一个 PR', { onclick: () => drawAsk() })

function openOnGithub() {
  g.openBrowserTab(target.url).catch((error) => g.reportError(`没能打开 GitHub：${error.message}`))
}

const STATE_WORD = { open: '打开', draft: '草稿', merged: '已合并', closed: '已关闭' }
const STATE_ICON = { open: 'git-pull-request', draft: 'git-pull-request-draft', merged: 'git-merge', closed: 'git-pull-request-closed' }

function head(repo, number, state) {
  const label = STATE_WORD[state]
  return h('div', { class: 'head' }, icon(state === 'merged' ? 'git-merge' : state === 'draft' ? 'git-pull-request-draft' : 'git-pull-request'),
    h('small', { class: 'repo', text: `${repo} #${number}` }), label ? h('small', { class: `state ${state}`, text: label }) : null)
}

function status(tone, iconName, text) {
  return h('small', { class: `status ${tone}` }, icon(iconName), h('span', { text, title: text }))
}

/** A phone has no `gugu.credentials`: what the card was sent with, and GitHub one tap away. */
function drawPhone() {
  root.replaceChildren(head(target.repo, target.number, null),
    h('strong', { class: 'title', id: 't', text: target.title || `${target.repo} #${target.number}` }),
    status('', 'smartphone', '手机上只显示发卡时的信息；检查、改动和合并请在电脑上看'),
    h('div', { class: 'actions' }, h('span', { class: 'spacer' }), button('在 GitHub 打开', { class: 'primary', onclick: openOnGithub }, icon('github'))))
}

function drawProblem(message, { signIn = false } = {}) {
  root.replaceChildren(head(target.repo ?? '', target.number ?? '', null),
    h('strong', { class: 'title', id: 't', text: target.title || 'GitHub PR' }),
    status(signIn ? 'wait' : 'bad', signIn ? 'github' : 'triangle-alert', message),
    h('div', { class: 'actions' },
      target.url ? button('在 GitHub 打开', { onclick: openOnGithub }, icon('external-link')) : null,
      target.url ? button('', { 'aria-label': '刷新', onclick: () => load() }, icon('refresh')) : null,
      fromTab ? h('span', { class: 'spacer' }) : null,
      fromTab ? another() : null))
}

/** Opened as a tab (no card behind it): ask for a PR instead of reading nothing. */
function drawAsk(problem = '', value = '') {
  ++listing
  const input = h('input', { type: 'text', 'aria-label': 'PR 链接', value, placeholder: 'https://github.com/owner/repo/pull/123 或 owner/repo#123' })
  const open = () => {
    const next = parseRef(input.value)
    if (next.error) return drawAsk(next.error, input.value)
    target = next
    start()
  }
  input.addEventListener('keydown', (event) => { if (event.key === 'Enter') open() })
  root.replaceChildren(h('div', { class: 'head' }, icon('git-pull-request'), h('small', { class: 'repo', text: 'GitHub PR' })),
    h('strong', { class: 'title', id: 't', text: '打开一个 PR' }),
    problem ? status('bad', 'triangle-alert', problem) : status('', 'info', '贴 PR 链接，或让智能体把 PR 发成群里的卡片'),
    h('div', { class: 'actions' }, inChat ? button('', { 'aria-label': '全部 PR', onclick: () => drawList() }, icon('chevron-left')) : null,
      input, button('打开', { class: 'primary', onclick: open })))
  input.focus()
}

// What to make on GitHub for this App: what it reads (PR, checks, reviews) and writes (merge, review). The host's dialog
// (`gugu.credentials.choose`, API 64) shows the same words above its form.
const TOKEN_HINT = 'GitHub 细粒度 token：仓库权限里 Pull requests 读写、Contents 只读'
const TOKEN_PAGE = 'https://github.com/settings/personal-access-tokens/new'
const canChoose = () => typeof g.credentials?.choose === 'function'

/** The host's dialog for this App's github.com credential; a choice draws again with it (`then`). */
async function chooseCredential(then, showProblem = (message) => g.reportError(message)) {
  try {
    const { chosen } = await g.credentials.choose('github.com', { hint: TOKEN_HINT, help: TOKEN_PAGE })
    if (chosen) { await forgetViewer(); await then() }
  } catch { showProblem('没能完成凭据设置，请重试') }
}

/** No usable github.com credential: what to make and where, and one button to the host's dialog; a choice reloads the card. */
function drawSetup(problem) {
  if (!canChoose() || byAgent) {
    return drawProblem(byAgent ? '这台电脑上还没有给这个 App 选 github.com 的凭据，需要人来选' : `${problem}。在 App 的权限里为 github.com 选一份凭据（密码库读不了时看「设置 › 密码」），然后点刷新`, { signIn: true })
  }
  const issue = status('wait', 'key-round', problem)
  const describe = (message, failed = false) => {
    issue.classList.toggle('bad', failed)
    issue.classList.toggle('wait', !failed)
    if (failed) issue.setAttribute('role', 'alert')
    else issue.removeAttribute('role')
    issue.replaceChildren(icon(failed ? 'triangle-alert' : 'key-round'), h('span', { text: message, title: message }))
  }
  const choose = () => {
    describe(problem)
    return chooseCredential(load, (message) => describe(message, true))
  }
  const openTokenHelp = async (event) => {
    event.preventDefault()
    try {
      await g.openBrowserTab(TOKEN_PAGE)
      describe(problem)
    } catch {
      describe('没能打开 GitHub 凭据帮助，请重试', true)
    }
  }
  root.replaceChildren(head(target.repo ?? '', target.number ?? '', null),
    h('strong', { class: 'title', id: 't', text: target.title || 'GitHub PR' }),
    issue,
    h('small', { class: 'meta' }, '需要一份 ', h('a', { href: TOKEN_PAGE, text: 'GitHub 细粒度 token', onclick: openTokenHelp }),
      '：选上这些仓库，Pull requests 读写，Contents 只读'),
    h('div', { class: 'actions' },
      target.url ? button('在 GitHub 打开', { onclick: openOnGithub }, icon('external-link')) : null,
      h('span', { class: 'spacer' }),
      fromTab ? another() : null,
      button('设置凭据', { class: 'primary', onclick: choose }, icon('key-round'))))
}

const TONE_ICON = { ok: 'circle-check', bad: 'x-circle', wait: 'loader-circle', done: 'git-merge' }
const KIND_ICON = { conflict: 'triangle-alert', blocked: 'circle-alert', behind: 'circle-alert', computing: 'loader-circle', closed: 'git-pull-request-closed', draft: 'git-pull-request-draft' }

const VERDICT = { APPROVED: '你已批准', CHANGES_REQUESTED: '你请求了修改' }

function draw({ pr }, state, you) {
  const reason = byAgent ? '只有人能合并' : busy ? '正在核对…' : state.reason
  const meta = `${pr.user?.login ?? ''} · ${pr.changed_files} 个文件 `
  const top = head(target.repo, target.number, prState(pr))
  // Where the person stands, in the head row (the card is 202 px high): asked to review, or their verdict.
  if (you?.asked || you?.mine) {
    top.append(h('small', { class: `you ${you.mine?.state === 'CHANGES_REQUESTED' ? 'bad' : you.mine ? 'ok' : 'wait'}`,
      text: you.mine ? VERDICT[you.mine.state] + (you.mine.stale ? '（旧提交）' : '') : '请你评审' }))
  }
  root.replaceChildren(top,
    h('strong', { class: 'title', id: 't', text: pr.title, title: pr.title }),
    h('small', { class: 'meta' }, meta, h('span', { class: 'add', text: `+${pr.additions}` }), ' ', h('span', { class: 'del', text: `−${pr.deletions}` }),
      ` · ${pr.head.sha.slice(0, 7)} → ${pr.base.ref}`),
    notice ? status('wait', 'info', notice) : status(state.tone, KIND_ICON[state.kind] ?? TONE_ICON[state.tone], state.line),
    h('div', { class: 'actions' },
      button('查看改动', { onclick: () => openDiff(pr) }),
      button('', { 'aria-label': '在 GitHub 打开', onclick: openOnGithub }, icon('external-link')),
      button('', { 'aria-label': '刷新', onclick: () => load() }, icon('refresh')),
      state.merge ? (reason ? h('small', { class: 'reason', text: reason }) : h('span', { class: 'spacer' })) : h('span', { class: 'spacer' }),
      you?.canReview && !byAgent ? button('评审', { ...(busy ? { disabled: '' } : {}), onclick: () => review() }, icon('circle-check')) : null,
      state.merge ? button('合并', { class: 'primary', ...(reason ? { disabled: '' } : {}), onclick: () => merge() }, icon('git-merge')) : null,
      fromTab ? another() : null))
}

let shown = null
let viewer = null
const redraw = () => shown && draw(shown, cardState(shown), viewerReview(shown, viewer))

/** One round: the PR's three reads and, the first time, the person's login, all at once. */
async function fresh() {
  const [got, login] = await Promise.all([readPr(target), viewer ?? viewerLogin()])
  shown = got
  viewer = login
  return got
}

async function load({ keepNotice = false } = {}) {
  if (!keepNotice) notice = ''
  try {
    const got = await fresh()
    const state = cardState(got)
    // Once merged or closed, GitHub's own line says what happened; a note from before (「已合并 · sha」) only repeats it.
    if (!state.merge) notice = ''
    draw(got, state, viewerReview(got, viewer))
  } catch (error) {
    // No github.com credential for this App, the vault can't be read here, or GitHub refuses the one chosen: set one up.
    if (error.code === 'unavailable') drawSetup('还没有给这个 App 选 GitHub 凭据')
    else if (error.status === 401) drawSetup(error.message)
    else drawProblem(error.message)
  }
}

async function openDiff(pr) {
  try {
    await g.modal.open({ entry: 'diff.html', title: `${target.repo} #${target.number} 的改动`, size: 'xl',
      data: { repo: target.repo, number: target.number, head: pr.head.sha, files: pr.changed_files, additions: pr.additions, deletions: pr.deletions } })
  } catch (error) { g.reportError(`没能打开改动：${error.message}`) }
}

/** Read again, then ask; the dialog merges with the head it showed (`PUT …/merge { sha }`), so a later push is refused by GitHub. */
async function merge() {
  if (busy || byAgent) return
  busy = true
  notice = ''
  redraw()
  try {
    const [now, repo, last] = await Promise.all([fresh(), read(`/repos/${target.repo}`), g.readData('merge-method.json')])
    const state = cardState(now)
    busy = false
    if (state.reason) { notice = `状态变了：${state.line}`; return redraw() }
    redraw()
    const result = await g.modal.open({ entry: 'confirm.html', title: `合并 ${target.repo} #${target.number}？`, size: 'sm',
      data: { repo: target.repo, number: target.number, title: now.pr.title, head: now.pr.head.sha, base: now.pr.base.ref,
        line: state.line, tone: state.tone, login: viewer, methods: mergeMethods(repo, JSON.parse(last ?? 'null')?.method) } })
    if (result?.notice) notice = result.notice
    if (result) await load({ keepNotice: true })
  } catch (error) {
    busy = false
    notice = error.message
    if (shown) redraw()
    else drawProblem(error.message)
  }
}

/**
 * GitHub's review: approve, request changes or comment, with a summary (required unless approving). Read again first, so
 * the review names the head the person is shown (`commit_id`); a push since then is said, not reviewed blind.
 */
async function review() {
  if (busy || byAgent) return
  const seen = shown?.pr.head.sha
  busy = true
  notice = ''
  redraw()
  try {
    const now = await fresh()
    busy = false
    const you = viewerReview(now, viewer)
    if (!you.canReview) { notice = '这个 PR 现在不能评审'; return redraw() }
    if (seen && now.pr.head.sha !== seen) { notice = `有新提交（${now.pr.head.sha.slice(0, 7)}），先看一眼改动再评审`; return redraw() }
    redraw()
    const result = await g.modal.open({ entry: 'review.html', title: `评审 ${target.repo} #${target.number}`, size: 'sm',
      data: { repo: target.repo, number: target.number, title: now.pr.title, head: now.pr.head.sha, login: viewer, mine: you.mine?.state ?? null } })
    if (result?.notice) notice = result.notice
    if (result) await load({ keepNotice: true })
  } catch (error) {
    busy = false
    notice = error.message
    if (shown) redraw()
    else drawProblem(error.message)
  }
}

// The list reads the chat's latest mentions (two searches, at most 2 pages of 100 each) and GitHub once per PR shown.
const LIST_MAX = 30
const PAGES = 2

/** The PRs this chat has seen: cards of this App (their content names it) and PR links, latest mention first. */
async function chatPrs(onRows) {
  const messages = new Map()
  let rows = []
  const search = async (query) => {
    let before
    for (let page = 0; page < PAGES; page++) {
      const got = await g.messages.search({ chat: ctx.chat.id, query, before, limit: 100 })
      for (const message of got.messages) if (!messages.has(message.id)) messages.set(message.id, message)
      rows = prsInMessages([...messages.values()].sort((a, b) => b.seq - a.seq)).slice(0, LIST_MAX)
      onRows(rows)
      if ((before = got.next) === null) break
    }
  }
  const searches = await Promise.allSettled(['github-pr', 'github.com'].map(search))
  return { rows, searchFailed: searches.some(search => search.status === 'rejected') }
}

function listHead(count) {
  return h('div', { class: 'head' }, icon('git-pull-request'),
    h('small', { class: 'repo', text: count ? `这个群里的 PR · ${count}` : '这个群里的 PR' }),
    button('', { 'aria-label': '打开其它 PR', title: '打开其它 PR', onclick: () => drawAsk() }, icon('link')),
    button('', { 'aria-label': '刷新', onclick: () => drawList() }, icon('refresh')))
}

/** One PR: GitHub's title, state and author when read; else what the chat said (a card's title, who sent it). */
function prRow(item) {
  const state = item.pr ? prState(item.pr) : null
  const named = item.pr?.title || item.title
  const title = named || `${item.repo} #${item.number}`
  const who = item.pr?.user?.login ?? item.sender
  // The subtitle names the PR only when the title does not already (a link brings no title until GitHub is read).
  const where = [named ? `${item.repo} #${item.number}` : null, who].filter(Boolean).join(' · ')
  const open = () => { ++listing; target = parseTarget({ repo: item.repo, number: item.number, title }); start() }
  return h('li', { tabindex: '0', role: 'button', 'aria-label': `${item.repo} #${item.number} ${title}`, onclick: open,
    onkeydown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open() } } },
  icon(STATE_ICON[state] ?? 'git-pull-request', { class: `state ${state ?? ''}` }),
  h('div', {}, h('strong', { text: title, title }),
    h('span', {}, where ? `${where} · ` : '', h('gugu-time', { datetime: item.pr?.updated_at ?? item.at }))),
  state ? h('small', { class: `state ${state}`, text: STATE_WORD[state] })
      : item.failure ? h('small', { class: 'bad', text: item.failure }) : null)
}

let listing = 0
/** The chat's PRs, most recently updated first; a click opens one as the card. */
async function drawList() {
  const mine = ++listing
  target = { none: true }
  const current = () => mine === listing
  const loading = h('small', { class: 'meta', text: '正在读取这个群的 PR…' })
  const list = h('ul', { class: 'list' })
  const setup = h('div', { hidden: '' })
  const searchIssue = h('div', { hidden: '' })
  let header = listHead()
  root.replaceChildren(header, loading, searchIssue, setup, list)
  const drawRows = (rows) => {
    if (!current() || !rows.length) return
    const next = listHead(rows.length)
    header.replaceWith(next)
    header = next
    list.replaceChildren(...rows.map(prRow))
    readyOnce()
  }
  const { rows, searchFailed } = await chatPrs(drawRows)
  if (!current()) return
  loading.remove()
  if (searchFailed) {
    searchIssue.hidden = false
    searchIssue.append(status('bad', 'triangle-alert', '没能读完这个群的 PR，请刷新重试'))
  }
  if (!rows.length && !searchFailed) {
    list.replaceWith(h('gugu-empty', { icon: 'git-pull-request' }, h('strong', { text: '这个群里还没有 PR' }),
      h('small', { text: '把 PR 链接发到群里，或者让智能体把 PR 发成卡片（「把这个 PR 发到群里：<链接>」），它就会出现在这里' })))
  }
  readyOnce()
  if (!hasGithub() || !rows.length) return
  const elements = [...list.children]
  const ordered = await Promise.all(rows.map(async (row, index) => {
    try {
      row.pr = await read(`/repos/${row.repo}/pulls/${row.number}`)
    } catch (error) {
      if (!current()) return elements[index]
      const signIn = error.code === 'unavailable' || error.status === 401
      const code = Number.isInteger(error.status) && error.status >= 400 && error.status <= 599 ? `（${error.status}）` : ''
      row.failure = signIn ? 'GitHub 凭据不可用' : `GitHub 状态读不到${code}`
      if (signIn && setup.hidden) {
        setup.hidden = false
        const label = 'GitHub 凭据不可用，状态读不到'
        setup.append(canChoose() && !byAgent
          ? h('div', { class: 'status wait' }, icon('key-round'), h('span', { text: label, title: label }), h('span', { class: 'spacer' }),
            button('设置凭据', { class: 'primary', onclick: () => chooseCredential(drawList) }, icon('key-round')))
          : status('wait', 'key-round', label))
      }
    }
    if (!current()) return elements[index]
    const before = elements[index]
    const after = prRow(row)
    const focused = document.activeElement === before
    before.replaceWith(after)
    if (focused) after.focus({ preventScroll: true })
    return after
  }))
  if (!current()) return
  const order = rows.map((_, index) => index).sort((a, b) =>
    Date.parse(rows[b].pr?.updated_at ?? rows[b].at) - Date.parse(rows[a].pr?.updated_at ?? rows[a].at))
  if (order.some((index, place) => index !== place)) {
    const focused = document.activeElement
    list.replaceChildren(...order.map(index => ordered[index]))
    if (ordered.includes(focused)) focused.focus({ preventScroll: true })
  }
}

async function start() {
  if (target.none && inChat) await drawList()
  else if (target.none) drawAsk()
  else if (target.error) drawProblem(target.error)
  else if (!hasGithub()) drawPhone()
  else await load()
}
await start()
// Drawn (the PR, a problem or the question): the host shows this page in place of the card it kept from last time.
readyOnce()

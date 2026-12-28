import { f, me, myName, $, html, render } from '/_gugu/1/glue.js'
import { wordsFor } from './lib/words.js'

// 輪廻転生 — the human side of the quality loop. The loop agent writes problem cards into this file; people read them
// by category and decide on a card (做 / 不做). A decision is recorded on the card under the person's id with the time;
// the loop reads it and moves the card's status. The page never changes a status itself.
//
// Layout (owner 11-30): categories | the category's cards (a fixed-width list) | the chosen card (all the rest). A
// category's 说明 (its skill, the instructions the loop scans it by) is configuration, not content: the gear beside the
// category puts the configuration in place of the card in the right column (nothing is laid over anything), to read,
// edit, rename, reorder or hide; closing it brings the card back. Narrow (a chat's side panel): two columns, and the
// card or the configuration replaces the list, with a way back.
//
// Data (maps keyed by id): { categories: {key: {name, order, skill: {folder, name}, hidden}}, cards: {id: card},
// people: {id: {name}} }. A card: { id, title, category, signal, status, owner, createdBy, location: [{file, line,
// symbol}], sections: [{label, md}], evidence, introducedBy, decisions: {userId: {choice, name, at}}, closed }.
// Closed cards (已超度) may sit in a second chat file, named by `archive: {folder, name}` with the same `cards` shape, so
// the data file stays small enough to open. It is read when 已超度 is first opened, the way a category's 说明 is read
// (the folder listed afresh, then gugu.files.open); until then that tab shows no count.

const SKILLS = '代码问题/skills'
const UNSETTLED = ['new', 'proposed', 'stale']
const FILTERS = {
  open: (c) => UNSETTLED.includes(c.status),
  doing: (c) => c.status === 'doing',
  closed: (c) => c.status === 'closed',
  wontfix: (c) => c.status === 'wontfix',
}

let archive = null      // { handle, cards }, after the archive opens
let archiveLoading = false
let archiveError = null
const cards = () => [...Object.values(f.data.cards ?? {}), ...Object.values(archive?.cards ?? {})]
const cardOf = (id) => f.data.cards?.[id] ?? archive?.cards?.[id]
const categoryList = () => Object.entries(f.data.categories ?? {}).map(([key, c]) => ({ key, ...c })).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
const visible = () => categoryList().filter((c) => !c.hidden)
const inFilter = (c, key) => FILTERS[key](c)

let category = null     // the category shown; null: the first visible one
let filter = 'open'
let chosen = null       // the card shown in the detail column
let config = null       // the right column shows a category's configuration (or the new-category form) instead of the card
let wide = false        // three columns (else the detail replaces the list); set by the size observer below

const context = await window.gugu.getContext()
const words = wordsFor(context.locale)
const place = { chat: context.chat.id }
const md = await window.gugu.markdown()

// People: members of the chat the App is open in (face, name, @-able here); anyone else by the name the loop
// recorded in data.people. The member list is read once.
let members = new Map()
try { members = new Map((await window.gugu.chats.members(place)).members.map((m) => [m.id, m])) }
catch (error) { window.gugu.reportError(words.membersFailed(error.message ?? error)) }
const nameOf = (id) => members.get(id)?.name ?? f.data.people?.[id]?.name ?? id

// face, name, what they did, and an @ that puts a mention of them into the composer beside the App (members only:
// a typed "@Name " routes to that member when sent, as one picked from the composer's own list does)
function person(id, role, size = 'sm') {
  const name = nameOf(id)
  return html`<span class="person" data-key=${id + role}><gugu-avatar user=${id} label=${name} size=${size}></gugu-avatar><span class="pname" title=${name}>${name}</span>${
    members.has(id) ? html`<button class="at" data-at=${id} aria-label=${words.mention(name)} title=${'@' + name}>@</button>` : ''}<small class="role">${role}</small></span>`
}
async function mention(id) {
  try { await window.gugu.dispatch(`@${nameOf(id)} `, { to: { chat: context.chat.id }, draft: true }) }
  catch (error) { window.gugu.reportError(words.mentionFailed(error.message ?? error)) }
}
function decide(id, choice) {
  const card = f.data.cards[id]
  if (!card) return
  card.decisions ??= {}
  card.decisions[me] = { choice, name: myName, at: new Date().toISOString() }
}
const short = (l) => l ? `${l.file.split('/').slice(-2).join('/')}${l.line ? ':' + l.line : ''}` : '—'

// ── left: categories, each with its unhandled count; the gear opens its configuration ──
function categoryNav() {
  const hidden = categoryList().filter((c) => c.hidden)
  return html`<p class="brand">${words.app}</p>
  <ul class="cats" aria-label=${words.categories}>${visible().map(({ key, name }) => {
    const n = cards().filter((c) => c.category === key && inFilter(c, 'open')).length
    return html`<li data-key=${key} class="cat" aria-selected=${String(category === key)}>
      <button class="cat-pick" data-category=${key} title=${name}><span class="cat-name">${name}</span><small class="n">${n}</small></button>
      <button class="gear" data-config=${key} aria-label=${words.settingsOf(name)} title=${words.settings}><gugu-icon name="settings"></gugu-icon></button></li>`
  })}</ul>
  <button class="new-cat" data-new-category><gugu-icon name="plus"></gugu-icon> ${words.newCategory}</button>
  ${hidden.length ? html`<details class="hidden-cats"><summary><small>${words.hidden(hidden.length)}</small></summary>
    <ul>${hidden.map(({ key, name }) => html`<li data-key=${key}><span>${name}</span><button data-unhide=${key}>${words.unhide}</button></li>`)}</ul></details>` : ''}`
}

// ── middle: the category's cards, one line each ──
function cardList() {
  const pool = cards().filter((c) => c.category === category)
  const list = pool.filter((c) => inFilter(c, filter)).sort((a, b) => a.id.localeCompare(b.id))
  return html`<header class="list-head"><h2>${f.data.categories?.[category]?.name ?? ''}</h2>
    <div role="tablist" aria-label=${words.statuses}>${Object.keys(FILTERS).map((key) =>
      html`<button role="tab" data-filter=${key} aria-selected=${String(filter === key)}>${words.filter[key]} <small>${key === 'closed' && f.data.archive && !archive?.handle ? '' : pool.filter((c) => inFilter(c, key)).length}</small></button>`)}</div></header>
  ${filter === 'closed' && archiveLoading ? html`<p class="archive-note muted" role="status">${words.readingArchive}</p>` : ''}
  ${filter === 'closed' && archiveError ? html`<div class="archive-note"><p role="alert">${archiveError}</p><button type="button" data-retry-archive>${words.retryArchive}</button></div>` : ''}
  ${list.length ? html`<ul class="rows">${list.map((c) => {
    const who = c.owner ?? c.createdBy
    return html`<li data-key=${c.id}><button class="row" data-card=${c.id} aria-current=${String(chosen === c.id)}>
      <span class=${'dot ' + c.status}></span><span class="t">${c.title}</span>
      <gugu-avatar user=${who} label=${nameOf(who)} size="xs"></gugu-avatar><code class="w">${short(c.location?.[0])}</code></button></li>`
  })}</ul>` : filter === 'closed' && (archiveLoading || archiveError) ? ''
    : html`<gugu-empty icon="check"><strong>${words.none[filter]}</strong></gugu-empty>`}`
}

// ── right: the chosen card ──
const sectionText = new Map()   // "<card>#<n>" -> markdown, drawn after render by gugu.markdown()
function detail() {
  const c = chosen && cardOf(chosen)
  if (!c) return html`<gugu-empty icon="mouse-pointer-click"><strong>${words.pickCard}</strong></gugu-empty>`
  const mine = c.decisions?.[me]?.choice
  return html`${wide ? '' : html`<button class="back" data-back><gugu-icon name="chevron-left"></gugu-icon> ${words.backToList}</button>`}
  <p class="crumb muted"><small>${c.id} · ${words.signal[c.signal] ?? c.signal} · ${c.introducedBy}</small></p>
  <h1>${c.title}</h1>
  <div class="meta"><span class=${'status ' + c.status}>${words.status[c.status] ?? c.status}</span>${c.owner ? person(c.owner, words.owner) : ''}${c.createdBy ? person(c.createdBy, words.creator) : ''}</div>
  <dl class="fields">
    <dt>${words.location}</dt><dd><ul class="locs">${(c.location ?? []).map((l) => html`<li><code>${l.file}${l.line ? ':' + l.line : ''}</code>${l.symbol ? html` <small class="muted">${l.symbol}</small>` : ''}</li>`)}</ul></dd>
    ${(c.sections ?? []).map((p, i) => { sectionText.set(`${c.id}#${i}`, p.md); return html`<dt>${p.label}</dt><dd class="md" data-md=${`${c.id}#${i}`}></dd>` })}
    <dt>${words.evidence}</dt><dd>${c.evidence ?? '—'}</dd>
    ${c.closed ? html`<dt>${words.closing}</dt><dd>${words.closed(c.closed.linesDeleted ?? '—', c.closed.linesAdded ?? 0, c.closed.mutation ?? '—')} ${c.closed.pr ?? ''}</dd>` : ''}
  </dl>
  ${['closed', 'wontfix'].includes(c.status) ? '' : html`<div class="acts">${Object.entries(words.choice).map(([k, label]) =>
    html`<button data-choice=${k} data-for=${c.id} aria-pressed=${String(mine === k)} class=${k === 'do' ? 'primary' : 'choice'}>${label}</button>`)}</div>`}
  ${Object.keys(c.decisions ?? {}).length ? html`<div class="decided">${Object.entries(c.decisions).map(([who, d]) =>
    html`<p data-key=${who}>${person(who, words.chose(words.choice[d.choice] ?? d.choice), 'xs')}<gugu-time datetime=${d.at}></gugu-time></p>`)}</div>` : ''}`
}
function drawText() {
  for (const el of $('#detail').querySelectorAll('[data-md]')) {
    const text = sectionText.get(el.dataset.md) ?? ''
    if (el.dataset.drawn === text) continue
    try { md.render(el, text) } catch (error) { window.gugu.reportError(words.drawFailed(el.dataset.md, error.message ?? error)) }
    el.dataset.drawn = text
  }
}

// ── the configuration, in the right column: a category's 说明 (its skill file in the group folder), its name / order /
// hiding; also where a new category is made. Plain DOM this page owns: an editor in it must survive re-renders. ──
// The skills folder is listed afresh each time a description is looked up (a dozen small entries): what the loop or
// another computer put there since is always seen. No cache, so nothing to go stale.
async function folderEntry(folder, name) {
  try {
    const entries = await window.gugu.files.list({ ...place, folder })
    return entries.find((e) => e.name === name) ?? null
  } catch (error) {
    if (error.code !== 'not-found') window.gugu.reportError(words.readFailed(folder, error.message ?? error))
    return null
  }
}
// The data says where each 说明 is: a chat may have moved the folder. SKILLS is only where a chat starts.
const skillEntry = (skill) => folderEntry(skill.folder ?? SKILLS, skill.name)
// First open is automatic. After a failure, only the explicit retry button reads the archive again.
async function openArchive(retry = false) {
  const where = f.data.archive
  if (!where || archive || archiveLoading || (archiveError && !retry)) return
  archiveLoading = true
  archiveError = null
  draw()
  let handle
  try {
    const entries = await window.gugu.files.list({ ...place, folder: where.folder })
    const entry = entries.find((e) => e.name === where.name)
    if (!entry) throw new Error(words.noArchive)
    handle = await window.gugu.files.open(entry)
    const loaded = { handle, cards: handle.data.cards ?? {} }
    handle.onChange(() => { loaded.cards = handle.data.cards ?? {}; draw() })
    archive = loaded
  } catch (error) {
    handle?.close()
    archiveError = words.archiveUnread
    window.gugu.reportError(words.archiveFailed(error?.message ?? error))
  } finally {
    archiveLoading = false
    draw()
  }
}
let panel = null            // the configuration shown in the right column: { key, handle, view }
function closeConfig() {
  panel?.view?.destroy(); panel?.handle?.close(); panel = null
  config = null
  $('#config').replaceChildren()
  draw()
}
function configShell(title) {
  config = true
  draw()
  const box = $('#config')
  box.innerHTML = '<header><button class="back" data-close-config><gugu-icon name="chevron-left"></gugu-icon> <span></span></button><h2></h2><button class="x" data-close-config><gugu-icon name="x"></gugu-icon></button></header><p class="note muted"></p><div class="body"></div><footer></footer>'
  box.querySelector('.back span').textContent = words.back
  box.querySelector('.x').setAttribute('aria-label', words.closeSettings)
  box.querySelector('h2').textContent = title
  return { body: box.querySelector('.body'), foot: box.querySelector('footer'), note: box.querySelector('.note') }
}
function btn(label, data, primary = false) {
  const b = document.createElement('button')
  b.textContent = label
  if (primary) b.className = 'primary'
  Object.assign(b.dataset, data)
  return b
}
async function openConfig(key) {
  panel?.view?.destroy(); panel?.handle?.close()
  const cat = f.data.categories[key]
  panel = { key }
  // the header says only what this is; the category's name is the 说明's own title just below
  const { body, foot, note } = configShell(words.categorySettings)
  note.textContent = words.aboutDescription
  const text = Object.assign(document.createElement('div'), { className: 'skill' })
  body.append(text)
  foot.append(btn(words.edit, { act: 'edit' }, true), btn(words.rename, { act: 'rename' }), btn(words.up, { act: 'up' }), btn(words.down, { act: 'down' }), btn(words.hide, { act: 'hide' }))
  const entry = cat.skill ? await skillEntry(cat.skill) : null
  if (!entry) { text.textContent = words.noDescription; return }
  try {
    const shown = panel
    shown.handle = await window.gugu.files.open(entry)
    const paint = () => { if (panel === shown && !shown.view) md.render(text, shown.handle.text, { file: entry }) }
    paint(); shown.handle.onChange(paint)
  } catch (error) { window.gugu.reportError(words.descriptionFailed(error.message ?? error)) }
}
async function configAction(act, button) {
  const key = panel?.key, cats = f.data.categories
  if (!key) return
  if (act === 'edit') {
    const text = $('#config .skill')
    if (panel.view) { panel.view.destroy(); panel.view = null; button.textContent = words.edit; md.render(text, panel.handle.text); return }
    if (!panel.handle) return
    const { EditorView, basicSetup, markdown } = await window.gugu.codemirror()
    text.replaceChildren()
    panel.view = new EditorView({ parent: text, extensions: [basicSetup, markdown(), EditorView.lineWrapping] })
    window.gugu.bind.codemirror(panel.view, panel.handle)
    button.textContent = words.done
    return
  }
  if (act === 'hide') { cats[key].hidden = true; if (category === key) category = null; closeConfig(); return }
  if (act === 'up' || act === 'down') {
    const list = visible(), i = list.findIndex((c) => c.key === key), j = act === 'up' ? i - 1 : i + 1
    if (j < 0 || j >= list.length) return
    f.transact(() => { const o = cats[list[i].key].order; cats[list[i].key].order = cats[list[j].key].order; cats[list[j].key].order = o })
    return
  }
  if (act === 'rename') {
    const foot = $('#config footer')
    if (foot.querySelector('input')) return
    const input = Object.assign(document.createElement('input'), { value: cats[key].name })
    input.setAttribute('aria-label', words.newName)
    foot.prepend(input, btn(words.ok, { act: 'rename-ok' }, true)); input.focus()
    return
  }
  if (act === 'rename-ok') {
    const name = $('#config footer input').value.trim()
    if (!name || name === cats[key].name) return openConfig(key)
    const entry = cats[key].skill ? await skillEntry(cats[key].skill) : null
    try {
      if (entry) await window.gugu.files.rename(entry, `${name}.md`)
      f.transact(() => { cats[key].name = name; if (cats[key].skill) cats[key].skill.name = `${name}.md` })
      openConfig(key)
    } catch (error) { window.gugu.reportError(words.renameFailed(error.message ?? error)) }
  }
}

// 「+ 新分类」: a name and a 说明 (CodeMirror, from a template); saving writes the 说明 into the group folder and adds
// the category. The loop starts finding cards for it on its next run.
async function openCreate() {
  panel?.view?.destroy(); panel?.handle?.close()
  panel = { key: null }
  const { body, foot } = configShell(words.newCategory)
  const label = document.createElement('label'); label.textContent = words.name + ' '
  const input = Object.assign(document.createElement('input'), { name: 'name', placeholder: words.nameExample })
  label.append(input)
  const note = Object.assign(document.createElement('p'), { className: 'muted note', textContent: words.whatToWrite })
  const ed = Object.assign(document.createElement('div'), { className: 'skill' })
  body.append(label, note, ed)
  foot.append(btn(words.save, { act: 'create' }, true), btn(words.cancel, { closeConfig: '' }))
  const { EditorView, basicSetup, markdown } = await window.gugu.codemirror()
  panel.view = new EditorView({ parent: ed, doc: words.template(words.newCategory), extensions: [basicSetup, markdown(), EditorView.lineWrapping] })
  input.focus()
}
async function create() {
  const input = $('#config input[name=name]'), name = input.value.trim()
  if (!name || categoryList().some((c) => c.name === name)) { input.setAttribute('aria-invalid', 'true'); return }
  try {
    const folder = categoryList().find((c) => c.skill?.folder)?.skill.folder ?? SKILLS
    await window.gugu.files.create({ ...place, folder, name: `${name}.md` }, panel.view.state.doc.toString().replace(new RegExp(`^# ${words.newCategory}$`, 'm'), () => `# ${name}`))
    const key = 'c-' + crypto.randomUUID().slice(0, 8)
    const order = Math.max(0, ...categoryList().map((c) => c.order ?? 0)) + 1
    f.data.categories[key] = { name, order, skill: { folder, name: `${name}.md` }, hidden: false, createdBy: me }
    category = key; chosen = null; closeConfig()
  } catch (error) { window.gugu.reportError(words.createFailed(error.message ?? error)) }
}

// ── layout, built once; render() fills the three columns ──
$('#shared').innerHTML = '<div class="app"><nav id="cats"></nav><section id="list"></section><article id="detail"></article><section id="config"></section></div>'
$('#config').setAttribute('aria-label', words.categorySettings)
const app = $('#shared .app')
new ResizeObserver(() => {
  const was = wide
  wide = app.clientWidth >= 900
  if (was !== wide) draw()
}).observe(app)
function draw() {
  if (!category || !f.data.categories?.[category] || f.data.categories[category].hidden) category = visible()[0]?.key ?? null
  if (chosen && cardOf(chosen)?.category !== category) chosen = null
  if (!chosen && wide) chosen = cards().filter((c) => c.category === category && inFilter(c, filter)).sort((a, b) => a.id.localeCompare(b.id))[0]?.id ?? null
  app.dataset.layout = wide ? 'three' : chosen || config ? 'detail' : 'list'
  app.dataset.pane = config ? 'config' : 'card'   // ❌ not data-config: that attribute marks the gear buttons
  render($('#cats'), categoryNav())
  render($('#list'), cardList())
  render($('#detail'), detail())
  drawText()
}

$('#shared').addEventListener('click', (e) => {
  const t = e.target
  const pick = t.closest('[data-category]')
  if (pick) { category = pick.dataset.category; chosen = null; if (config) return closeConfig(); return draw() }
  const gear = t.closest('[data-config]')
  if (gear) return openConfig(gear.dataset.config)
  if (t.closest('[data-close-config]')) return closeConfig()
  if (t.closest('[data-new-category]')) return openCreate()
  const un = t.closest('[data-unhide]')
  if (un) { f.data.categories[un.dataset.unhide].hidden = false; return }
  if (t.closest('[data-retry-archive]')) return openArchive(true)
  const fl = t.closest('[data-filter]')
  if (fl) { filter = fl.dataset.filter; chosen = null; if (filter === 'closed') openArchive(); return draw() }
  const row = t.closest('[data-card]')
  if (row) { chosen = row.dataset.card; if (config) return closeConfig(); draw(); if (!wide) window.scrollTo(0, 0); return }
  if (t.closest('[data-back]')) { chosen = null; return draw() }
  const at = t.closest('[data-at]')
  if (at) return mention(at.dataset.at)
  const choice = t.closest('[data-choice]')
  if (choice) return decide(choice.dataset.for, choice.dataset.choice)
  const act = t.closest('[data-act]')
  if (act) return act.dataset.act === 'create' ? create() : configAction(act.dataset.act, act)
})
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && config) closeConfig() })
f.onChange(draw)
draw()

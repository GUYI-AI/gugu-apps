/* global gugu */ // window.gugu: the platform runtime puts it on the page before this module runs.
// 论文共读 — the shelf: the tab that claims no file. Where it is decides what it lists:
// - the App's own page (its icon in the left bar; no chat, no session): the person's library — every paper in every chat
//   they are in (files.search), each with where it is, its marks, who is reading it and their own mastery and due cards;
//   an import goes into the chat they pick and opens in the reader. A folder mounted on a group is not listed here: this
//   page is in no group, and gugu tells a page a group's folders only in that group (ctx.chat.folders). Its PDFs open
//   from the group's folder, in the reader.
// - a chat: that chat's papers, imports go there. (Today a chat's side panel holds only the folder and Apps opened for a
//   file — GroupAppSlot — so this is for when it holds Apps of their own; the code is the same.)
// - a session's tab: its working copy's PDFs, a folder at a time (gugu lists a working copy one folder per call). A
//   session's tab has its private chat too; the working copy is what this tab is about.
// An arXiv id, a DOI or a link imports a paper (lib/import-box.js), or a PDF is uploaded. A paper clicked opens right
// here in the same reader a chat's panel uses (reader.html?file=…), with everything it does; its due cards, on Cards.
import { importFailure, importInto, uploadInto } from './lib/import-box.js'
import { folderOf, isNotes, isPdf, notesNameOf, placeOfEntry } from './lib/paper.js'
import { isDue, mastery } from './lib/review.js'
import { fmt, stringsFor } from './lib/strings.js'

const $ = (id) => document.getElementById(id)
const MAX_OPEN = 40 // notes files opened for their counts; past that, a row says only its name
const state = { t: stringsFor(navigator.language), ctx: null, place: null, folder: '', library: false, entries: [], notes: new Map(), unreadableNotes: new Set(), me: null, targets: [], note: null }
const TARGET_KEY = 'paper-club.target' // the place an import goes, remembered on this screen

async function start() {
  const ctx = await gugu.getContext()
  state.ctx = ctx
  state.t = stringsFor(ctx.locale)
  const t = state.t
  $('ref').placeholder = t.importPlaceholder
  $('ref').setAttribute('aria-label', t.importPlaceholder)
  $('import-go').textContent = t.import
  $('upload').textContent = t.upload
  state.place = placeOf(ctx)
  state.library = !state.place
  if (ctx.workspace) {
    $('import').hidden = true
    $('list-title').hidden = false
    $('list-title').textContent = t.sessionShelf
  }
  if (state.library) {
    $('target').hidden = false
    $('target').setAttribute('aria-label', t.importInto)
    $('target').onchange = () => { remember($('target').value); refresh() }
    $('list-title').textContent = t.library
    // Every chat's folder can change: the list is read again when the page is looked at again.
    gugu.onContextChanged((next) => { if (!followPlace(next) && next.layout?.visible) refresh() })
    return refresh()
  }
  // A chat's change is its own; a working copy's is any path in it: only one in the folder on screen redraws the shelf.
  const inFolder = (path) => path.split('/').slice(0, -1).join('/') === state.folder
  gugu.files.onChanged(state.place, (change) => { if (!change.changes || change.changes.some((c) => inFolder(c.path))) refresh() })
  gugu.onContextChanged((next) => { followPlace(next) })
  await refresh()
}

/** Where the shelf is: a session's working copy, else a chat, else (null) the person's library. */
function placeOf(ctx) {
  return ctx.workspace ? { workspace: ctx.workspace.id } : ctx.chat ? { chat: ctx.chat.id } : null
}

/**
 * A tab can be told where it is after it first asked (a tab moved to a task is bound a moment later): when the place a
 * change brings is not the one this page set up, the page starts again from the context it has now.
 */
function followPlace(next) {
  state.ctx = { ...state.ctx, ...next }
  if (JSON.stringify(placeOf(state.ctx)) === JSON.stringify(state.place)) return false
  location.reload()
  return true
}

let refreshing = null
async function refresh() {
  if (refreshing) return refreshing
  refreshing = (async () => {
    try {
      state.entries = state.library ? await libraryEntries()
        : await gugu.files.list(state.place.workspace ? { ...state.place, folder: state.folder } : state.place)
      // A new folder can be opened while notes for the visible papers are still loading.
      void drawWithNotes(state.entries).catch((error) => say(fmt(state.t.failed, { e: error.message }), 'error'))
    } catch (error) {
      say(fmt(state.t.failed, { e: error.message }), 'error')
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

/** The library: every PDF and notes file in the person's chats. The places an import may go: the chats with papers. */
async function libraryEntries() {
  const [pdfs, notes] = await Promise.all([
    gugu.files.search({ suffixes: ['.pdf'], limit: 200 }),
    gugu.files.search({ query: '.paper', suffixes: ['.json'], limit: 200 }),
  ])
  const chats = new Map()
  for (const e of [...pdfs, ...notes]) if (e.chat && !chats.has(e.chat)) chats.set(e.chat, e.chatName ?? e.chat)
  drawTargets(chats)
  return [...pdfs, ...notes]
}

function drawTargets(chats) {
  const t = state.t
  state.targets = [...chats].map(([id, name]) => ({ value: `chat:${id}`, place: { chat: id }, label: name }))
  const select = $('target')
  const want = select.value || remembered()
  select.replaceChildren(...state.targets.map((x) => Object.assign(document.createElement('option'), { value: x.value, textContent: x.label })))
  if (state.targets.some((x) => x.value === want)) select.value = want
  $('import').hidden = state.targets.length === 0
  // Papers in a folder on a computer are not listed here: where they are read instead.
  state.note = t.libraryFolders
}

const targetPlace = () => state.targets.find((x) => x.value === $('target').value)?.place ?? null

function remembered() {
  try { return localStorage.getItem(TARGET_KEY) ?? '' } catch { return '' }
}
function remember(value) {
  try { localStorage.setItem(TARGET_KEY, value) } catch { /* a screen that keeps nothing: picked again next time */ }
}

/** Draw the list first, then enrich it with live counts and readers; ones gone are let go. */
async function drawWithNotes(entries) {
  const want = entries.filter(isNotes).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, MAX_OPEN)
  const ids = new Set(want.map((e) => e.id))
  for (const [id, f] of state.notes) if (!ids.has(id)) { f.close(); state.notes.delete(id) }
  for (const id of state.unreadableNotes) if (!ids.has(id)) state.unreadableNotes.delete(id)
  draw()
  const unopened = want.filter((e) => !state.notes.has(e.id))
  if (!unopened.length) return
  await Promise.all(
    unopened.map(async (entry) => {
      let f
      try {
        f = await gugu.files.open(entry)
        if (entries !== state.entries) { f.close(); return }
        state.unreadableNotes.delete(entry.id)
        state.notes.set(entry.id, f)
        state.me ??= f.presence.self.userId
        f.onChange(() => draw())
        f.presence.onChange(() => draw())
      } catch (error) {
        // Attribute only a failed open in the current list. Keep the existing App diagnostic.
        if (!f && entries === state.entries) state.unreadableNotes.add(entry.id)
        gugu.reportError(`${entry.name}: ${error.message}`)
      }
    }),
  )
  if (entries === state.entries) draw()
}

function notesOf(pdf) {
  for (const f of state.notes.values()) if (f.data.pdf === pdf.id) return f
  return null
}

// A failed open cannot reveal its PDF id. Use the reader's existing sibling name in the same place and folder.
function notesFileKey(entry, name) {
  const { chat, workspace } = state.place ?? placeOfEntry(entry)
  return chat || workspace ? JSON.stringify([chat ?? null, workspace ?? null, folderOf(entry), name]) : null
}

function draw() {
  const t = state.t
  const unreadable = new Set(state.entries.filter((e) => state.unreadableNotes.has(e.id))
    .map((e) => notesFileKey(e, e.name)).filter(Boolean))
  const pdfs = state.entries.filter(isPdf).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
  // The library's note (where a folder's papers are read) is a line above its papers, and under its empty page's words.
  $('note').hidden = !(state.note && pdfs.length)
  $('note').textContent = state.note ?? ''
  const folders = state.place?.workspace ? state.entries.filter((e) => e.type === 'folder').sort((a, b) => a.name.localeCompare(b.name)) : []
  if (!pdfs.length && !folders.length && !state.folder) return empty(state.library ? t.libraryEmpty : state.place?.chat ? t.shelfEmpty : t.sessionEmpty, state.library ? state.note : null)
  $('list-title').hidden = false
  $('empty').replaceChildren()
  $('papers').replaceChildren(
    ...folderRows(folders),
    ...pdfs.map((pdf) => {
      const f = notesOf(pdf)
      const meta = f?.data.meta ?? {}
      const li = document.createElement('li')
      li.tabIndex = 0
      li.setAttribute('role', 'button')
      const text = document.createElement('div')
      const title = document.createElement('strong')
      title.textContent = meta.title || pdf.name.replace(/\.pdf$/i, '')
      const sub = document.createElement('span')
      const marks = Object.keys(f?.data.highlights ?? {}).length
      const readers = new Set((f?.presence.others ?? []).filter((p) => p.state?.page).map((p) => p.userId)).size
      sub.textContent = [
        !f && unreadable.has(notesFileKey(pdf, notesNameOf(pdf.name))) ? t.notesUnreadable : null,
        meta.year,
        meta.authors?.length ? `${meta.authors[0]}${meta.authors.length > 1 ? ' …' : ''}` : null,
        marks ? fmt(t.marks, { n: marks }) : null,
        readers ? `${readers} ${t.readingNow}` : null,
        state.library ? pdf.chatName : null,
        due(f) ? fmt(t.dueCount, { n: due(f) }) : null,
      ].filter(Boolean).join(' · ')
      text.append(title, sub)
      li.append(text)
      const cards = f?.data.cards ?? {}
      if (Object.keys(cards).length && state.me) {
        const concepts = mastery(cards, f.data.reviews?.[state.me])
        const total = concepts.reduce((sum, c) => sum + c.mastery * c.cards.length, 0) / Object.keys(cards).length
        const mine = document.createElement('span')
        mine.className = 'mine'
        const bar = document.createElement('progress')
        bar.max = 100
        bar.value = Math.round(total * 100)
        const small = document.createElement('small')
        small.textContent = `${Math.round(total * 100)}%`
        mine.append(bar, small)
        li.append(mine)
      }
      // Read it right here: the same reader as a chat's panel (reader.html), told which file in the address.
      const open = (tab) => { location.href = readerUrl(pdf, tab) }
      if (due(f)) {
        const review = document.createElement('button')
        review.type = 'button'
        review.textContent = `${t.review} · ${due(f)}`
        review.onclick = (e) => { e.stopPropagation(); open('cards') }
        li.append(review)
      }
      li.onclick = () => open()
      li.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() } }
      return li
    }),
  )
}

/** A working copy's folders as rows that open in place, and ".." up from a folder: its PDFs are read a folder at a time. */
function folderRows(folders) {
  if (!state.place?.workspace) return []
  const row = (label, folder) => {
    const li = document.createElement('li')
    li.tabIndex = 0
    li.setAttribute('role', 'button')
    li.className = 'folder'
    const name = document.createElement('strong')
    name.textContent = label
    li.append(name)
    const go = () => { state.folder = folder; refresh() }
    li.onclick = go
    li.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go() } }
    return li
  }
  const up = state.folder.split('/').slice(0, -1).join('/')
  return [...(state.folder ? [row(`.. (${state.folder})`, up)] : []), ...folders.map((f) => row(`${f.name}/`, f.path))]
}

/** This person's cards on a paper that are due now. */
function due(f) {
  const cards = Object.keys(f?.data.cards ?? {})
  const mine = f?.data.reviews?.[state.me] ?? {}
  return cards.filter((id) => isDue(mine[id])).length
}

/** The reader for one paper, in this page: its file (and its chat or working copy) in the address, a tab to start on. */
function readerUrl(pdf, tab) {
  const q = new URLSearchParams({ file: pdf.id, ...placeOfEntry(pdf), from: 'shelf', ...(tab ? { tab } : {}) })
  return `reader.html?${q}`
}

function empty(text, more) {
  $('papers').replaceChildren()
  const node = document.createElement('gugu-empty')
  node.setAttribute('icon', 'book-open')
  const strong = document.createElement('strong')
  strong.textContent = text
  node.append(strong)
  if (more) node.append(Object.assign(document.createElement('small'), { textContent: more }))
  $('empty').replaceChildren(node)
}

// ─── import (lib/import-box.js: the one way, shared with the reader's import box) ────

/** Where an import goes: this chat or working copy, or (the library) the place picked. */
const importPlace = () => (state.library ? targetPlace() : state.place)

async function onImport(event) {
  event.preventDefault()
  const input = $('ref').value.trim()
  say(state.t.importing)
  $('import-go').disabled = true
  try {
    const place = importPlace()
    const done = await importInto(place, input)
    say(fmt(state.t.imported, { title: done.title }))
    $('ref').value = ''
    // From the library, the paper opens to be read at once.
    if (state.library && done.pdf) return void (location.href = readerUrl({ id: done.pdf, ...place }))
    await refresh()
  } catch (error) {
    say(importFailure(error, state.t, input), 'error')
  } finally {
    $('import-go').disabled = false
  }
}

async function onUpload() {
  try {
    const entries = await uploadInto(importPlace())
    if (entries.length) {
      say(fmt(state.t.imported, { title: entries.map((e) => e.name).join(', ') }))
      await refresh()
    }
  } catch (error) {
    say(fmt(state.t.failed, { e: error.message }), 'error')
  }
}

function say(text, kind = 'info') {
  const banner = $('banner')
  banner.hidden = !text
  banner.textContent = text ?? ''
  banner.dataset.kind = kind
  banner.setAttribute('role', kind === 'error' ? 'alert' : 'status')
}

$('import').onsubmit = onImport
$('upload').onclick = onUpload
start().catch((error) => {
  say(fmt(state.t.failed, { e: error.message }), 'error')
  gugu.reportError(error.message)
})


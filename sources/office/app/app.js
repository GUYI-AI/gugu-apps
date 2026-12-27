/* global gugu */ // window.gugu: the platform runtime puts it on the page before this module runs.
// 咕咕办公 (code: office) — the built-in App for Office files in a chat's folder. It opens the file the host hands it
// (its claim: opensFiles .pptx, .xlsx; a click in the folder's list goes through gugu.files.openWith): a deck drawn and
// its shapes picked, or a workbook drawn and its cells and ranges picked; the picks put in the chat's composer as pills
// for the person to @ an agent with. The agent changes the file in its own shell, with this App's skill and its scripts
// (skills/office); what is on screen follows the file as it changes. A pill clicked opens the file here at its
// place (onLink).
//
// Built only on the public App API: getContext / onContextChanged, files.open / onChanged, showContextMenu, dispatch, onLink,
// setTabTitle.
// - Each kind of file is its own view module (KINDS, by the suffix the host handed it for): the page around it is the
//   same — the file opened, followed as it changes, the picks put in the composer.
// - Following: the file's chat is heard (files.onChanged, its chat named by the file) from before the file is read; what
//   it says of this file (#7257: its entry as it is now) is the truth for it — content saved after the one drawn (its
//   `updatedAt`, whoever saved it) is drawn again, or, with picks waiting, said, and drawn when the person says so.

const $ = (id) => document.getElementById(id)

const STRINGS = {
  zh: {
    title: '咕咕办公',
    noFile: '从群文件夹里点开一份演示稿（.pptx）或表格（.xlsx），就在这里打开。',
    notMine: '咕咕办公打不开这种文件：{name}',
    gone: '这份文件已经不在群文件夹里了。',
    unavailable: '暂时无法读取，可以联系上传的人',
    cloudDeleted: '云端已删除，可以让上传的人重新发',
    unfollowed: '读不了群文件夹（没有 files:read），这份文件有了新版本也看不到。',
    failed: '出错了：{e}',
    loading: '正在打开…',
    loadingUpdate: '正在打开新的一版，暂时显示当前版本。',
    pptxFailed: '这份演示稿打不开：{e}',
    picksDispatch: '交给智能体…',
    picksClear: '取消全部选择',
    tooMany: '一次最多引用 8 处，请先减少选区',
    unpick: '去掉这一处',
    placeGone: '这一处在现在这一版里找不到了。',
    placeHidden: '这一处在一张隐藏的表上，这里不显示。',
    newVersion: '这份文件改过了；画面上还是改之前的样子。',
    newVersionPicks: '这份文件改过了；你攒着的 {k} 处是在改之前选的，打开新的一版就不留了。',
    openNew: '打开新的一版',
    pptxSlide: '第 {n} 页',
    pptxShape: '形状 {id}',
    pptxNth: '（这一页第 {k} 个 id 相同的）',
    pptxBoxShapes: '框选的 {n} 个形状',
    pptxBoxEmpty: '框选的空白处',
    xlsxFailed: '这份表格打不开：{e}',
    xlsxLocale: 'zh_CN',
    xlsxNoSheets: '这份表格里没有能打开的工作表',
    xlsxAbout: '关于这张表',
    xlsxPending: '有 {n} 个公式还没算出结果，用 Excel 或 WPS 打开时会算。',
    xlsxNotDrawn: '这张表里有 {what} 没画出来。',
    xlsxCharts: '{n} 张图表',
    xlsxPictures: '{n} 张图片',
    xlsxAnd: '、',
  },
  en: {
    title: 'Gugu Office',
    noFile: 'Open a deck (.pptx) or a workbook (.xlsx) from a chat\'s folder and it opens here.',
    notMine: 'Gugu Office does not open this kind of file: {name}',
    gone: 'This file is no longer in the chat\'s folder.',
    unavailable: 'Temporarily unreadable. Contact the uploader.',
    cloudDeleted: 'The cloud copy was deleted. Ask the uploader to send it again.',
    unfollowed: 'The chat\'s folder cannot be read here (no files:read): a new version of this file will not show.',
    failed: 'Something went wrong: {e}',
    loading: 'Opening…',
    loadingUpdate: 'Showing the current version while the new one opens.',
    pptxFailed: 'This deck cannot be opened: {e}',
    picksDispatch: 'Hand to agent…',
    picksClear: 'Clear selection',
    tooMany: 'Select up to 8 places to cite',
    unpick: 'Take this one back',
    placeGone: 'That place is not in the version shown now.',
    placeHidden: 'That place is on a hidden sheet, not shown here.',
    newVersion: 'This file has changed; what is shown is from before.',
    newVersionPicks: 'This file has changed; the {k} you gathered were picked before it did and go when the new one opens.',
    openNew: 'Open the new version',
    pptxSlide: 'Slide {n}',
    pptxShape: 'shape {id}',
    pptxNth: ' (no. {k} with that id on this slide)',
    pptxBoxShapes: 'a box around {n} shape{s}',
    pptxBoxEmpty: 'a box around nothing',
    xlsxFailed: 'This workbook cannot be opened: {e}',
    xlsxLocale: 'en',
    xlsxNoSheets: 'This workbook has no sheet that opens',
    xlsxAbout: 'About this sheet',
    xlsxPending: '{n} formula{s} with no result yet: Excel or WPS calculates on opening.',
    xlsxNotDrawn: 'This sheet has {what} not drawn here.',
    xlsxCharts: '{n} chart{s}',
    xlsxPictures: '{n} picture{s}',
    xlsxAnd: ' and ',
  },
}

/**
 * Each view owns selection and navigation. The page gives both views the same file menu,
 * using the same refOf(pick, t) as the keyboard shortcut and the host's recipient picker.
 */
const xlsx = async () => {
  const { mountXlsx, refOf } = await import('./xlsx-view.js')
  return { mount: mountXlsx, refOf, failed: 'xlsxFailed' }
}
const KINDS = {
  '.pptx': async () => {
    const { mountPptx, refOf } = await import('./pptx-view.js')
    return { mount: mountPptx, refOf, failed: 'pptxFailed' }
  },
  '.xlsx': xlsx,
  // A macro-enabled workbook draws and picks the same; the skill's script only reads it.
  '.xlsm': xlsx,
}

const state = {
  ctx: null,
  t: STRINGS.zh,
  /** The file on screen and its pending selection. */
  current: null,
  /** The open in progress ({ id }: the file's; `heard`: what its chat said of it meanwhile): a newer one makes an older
   *  one's answer moot. */
  opening: null,
  /** The chat whose files are heard, and how to stop hearing them. */
  watching: null,
  unwatch: null,
  /** Where a pill pointed (`query`, its `at`) and in which file (`file`, the link's): shown once that file is drawn. */
  place: null,
}

const fmt = (template, values) => template.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ''))
const isZh = (locale) => String(locale || '').toLowerCase().startsWith('zh')
const can = (capability) => !!state.ctx?.capabilities?.includes(capability)
/** A chat file the file service says cannot be read (as the Files App says it): why, or null. */
const unreadable = (entry) => entry.availability === 'unavailable' ? state.t.unavailable
  : ['expired', 'deleted'].includes(entry.availability) || entry.expiredAt ? state.t.cloudDeleted : null
const suffixOf = (entry) => (entry.suffix ?? entry.name.match(/\.[^.]+$/)?.[0] ?? '').toLowerCase()

// ─── context ────────────────────────────────────────────────────────────────

// Opened for a file (ctx.file): that file, for as long as the page is. Opened for none (from the App list): what it is for.
async function applyContext(ctx) {
  state.ctx = ctx
  state.t = isZh(ctx.locale) ? STRINGS.zh : STRINGS.en
  document.documentElement.lang = isZh(ctx.locale) ? 'zh-CN' : 'en'
  document.title = state.t.title
  if (state.current?.held) showNewVersion(state.current)
  // Its theme or language changed, the file being opened already: not opened again.
  if (ctx.file && state.current?.entry.id !== ctx.file.id && state.opening?.id !== ctx.file.id) await openHanded()
  else if (!ctx.file) {
    closeCurrent()
    showMessage(state.t.noFile)
    titleTab(null)
  }
}

/** The tab's (the side panel's header's) title: the file's name, as the folder's list says it; the App's without one. */
function titleTab(entry) {
  const title = entry ? entry.displayName ?? entry.name : state.t.title
  Promise.resolve(gugu.setTabTitle(title)).catch((error) => showBanner(fmt(state.t.failed, { e: error.message }), 'error'))
}

// ─── the file ───────────────────────────────────────────────────────────────

async function openHanded() {
  const token = { id: state.ctx.file.id, heard: null }
  state.opening = token
  // A place is the file's its link names (#7257): another file opening drops it.
  if (state.place && state.place.file !== token.id) state.place = null
  closeCurrent()
  // The first file of the page: the host's loading mark says it (index.html `reading`); a later one says so here.
  if (!document.body.classList.contains('reading')) showMessage(state.t.loading)
  // Heard from before it is read: a version saved while it is opened is not missed.
  follow(state.ctx.file.chat ?? state.ctx.chat?.id)
  const why = unreadable(state.ctx.file)
  if (why) {
    state.opening = null
    titleTab(state.ctx.file)
    return showMessage(why)
  }
  try {
    const file = await gugu.files.open(state.ctx.file)
    if (state.opening !== token) {
      file.close()
      return
    }
    const load = KINDS[suffixOf(file.entry)]
    if (file.type !== 'binary' || !load) {
      file.close()
      // Not one of its files: its chat is not heard (nor said to be unheard).
      follow(null)
      hideBanner()
      showMessage(fmt(state.t.notMine, { name: file.entry.name }))
      return
    }
    titleTab(file.entry)
    await mountFile(file, await load(), token)
  } catch (error) {
    if (state.opening === token) showMessage(fmt(state.t.failed, { e: error.message }))
  } finally {
    if (state.opening === token) state.opening = null
  }
}

/** Hear the file's chat (its files as they change: #7257), once per chat; null: none. */
function follow(chat) {
  if (state.watching === chat) return
  state.unwatch?.()
  state.unwatch = null
  state.watching = null
  if (!chat) return
  if (!can('files:read') && !can('files:write')) {
    showBanner(state.t.unfollowed, 'error', true)
    return
  }
  state.watching = chat
  state.unwatch = gugu.files.onChanged({ chat }, heard)
}

/** What the chat says of this file: its entry as it is now, or gone — held for it while it is still being opened. */
function heard(change) {
  if (change.kind !== 'entries') return
  const id = state.current?.entry.id ?? state.opening?.id
  const fresh = change.entries.find((e) => e.id === id) ?? (change.gone.includes(id) ? 'gone' : null)
  if (!fresh) return
  if (state.current) seen(state.current, fresh)
  else if (state.opening) state.opening.heard = fresh
}

/** When a file's content was saved, as a number that only grows (`updatedAt`); 0 when the host does not say. */
const savedAt = (entry) => Date.parse(entry?.updatedAt ?? '') || 0

/** The open file as its chat says it now: gone, or its name and when it was saved (someone saved it since: drawn, `moved`). */
function seen(current, fresh) {
  if (fresh === 'gone') return showBanner(state.t.gone, 'error', true)
  current.entry = fresh
  titleTab(fresh)
  if (savedAt(fresh) > current.latest) {
    current.latest = savedAt(fresh)
    moved(current)
  }
}

function closeCurrent() {
  const current = state.current
  if (!current) return
  state.current = null
  current.view?.destroy()
  current.file.close()
  $('preview').replaceChildren()
  hideBanner()
}

// ─── the view: drawn, picked from, drawn again ──────────────────────────────

async function mountFile(file, kind, token) {
  const t = state.t
  // `drawn`: when what is on screen was saved; `latest`: the newest the chat has said. `held`: a newer one waits for the person.
  const at = savedAt(file.entry)
  const current = { entry: file.entry, file, kind, view: null, drawn: at, latest: at, selectionVersion: 0, held: false, redrawing: null, failure: null }
  state.current = current
  // Heard while it was opened: on it now, before what is heard while its bytes are read (which goes on it at once).
  if (token.heard) seen(current, token.heard)
  try {
    const bytes = new Uint8Array(await (await file.blob()).arrayBuffer())
    if (state.opening !== token) return
    // Another file opened while this one was read: it is not put over that one.
    current.view = await kind.mount($('preview'), bytes, { t, ...selectionEvents(current), wanted: () => state.current === current })
    if (!current.view) return
    if (state.current !== current) {
      current.view.destroy()
      return
    }
    reveal()
    document.body.dataset.state = 'doc'
    showPlace()
    // Saved again while this one was opened or read: its chat said so (heard), and it is drawn now.
    moved(current)
  } catch (error) {
    if (state.current === current) showMessage(fmt(t[kind.failed], { e: error.message }))
  }
}

// The open file was saved after the content drawn. Nothing waiting to be sent: it is drawn again where the person
// is. Picks waiting were made on the drawn one, so then the person says when (a banner).
function moved(current) {
  if (state.current !== current || !current.view || current.redrawing || current.latest <= current.drawn) return
  if (current.held || current.view.picks().length) {
    showNewVersion(current)
    return
  }
  const from = { drawn: current.drawn, latest: current.latest }
  const banner = $('banner')
  // The previous view stays usable. Make its age explicit during the byte read, without covering a prior warning.
  const pending = banner.hidden ? state.t.loadingUpdate : null
  if (pending) showBanner(pending, 'info', true)
  current.redrawing = redraw(current).finally(() => {
    current.redrawing = null
    if (state.current === current && pending && banner.textContent === pending) hideBanner()
    // Looked at again when the redraw moved on (a newer one may have come meanwhile) or now waits for the person; one
    // that found nothing newer to draw (an open behind the list) waits for the list to say more.
    if (current.held || current.drawn !== from.drawn || current.latest !== from.latest) moved(current)
  })
}

// Said again as the picks change; a redraw that failed says why, and the button tries again.
function showNewVersion(current) {
  const t = state.t
  current.held = true
  const k = current.view.picks().length
  const said = k ? fmt(t.newVersionPicks, { k }) : t.newVersion
  showBanner(current.failure ? `${said} ${fmt(t.failed, { e: current.failure.message })}` : said, current.failure ? 'error' : 'info', true)
  const open = Object.assign(document.createElement('button'), { type: 'button', textContent: t.openNew })
  open.onclick = () => {
    if (state.current !== current) return
    current.view.clear()
    current.held = false
    current.failure = null
    hideBanner()
    moved(current)
  }
  $('banner').append(' ', open)
}

// The new version's view replaces the old one, its handle the old one's. The old one stays on screen while the new one
// is read and swaps in one step (the view's replaceChildren), so nothing flashes and the scroll stays where it is.
// The person keeps using the old one meanwhile: a pick made or a box being drawn by the time the new one is ready, and
// it is not swapped in — the new version waits for the person (the banner), as when picks waited from the start.
async function redraw(current) {
  let file = null
  try {
    file = await gugu.files.open(state.ctx.file)
    if (state.current !== current) return
    // What is on screen already: nothing to draw again.
    if (savedAt(file.entry) <= current.drawn) return
    const bytes = new Uint8Array(await (await file.blob()).arrayBuffer())
    if (state.current !== current) return
    const idle = () => state.current === current && !current.held && current.view.picks().length === 0 && !current.view.dragging()
    const next = await current.kind.mount($('preview'), bytes, { t: state.t, ...selectionEvents(current), wanted: idle, previous: current.view })
    if (!next) {
      if (state.current === current) current.held = true
      return
    }
    if (state.current !== current) {
      next.destroy()
      return
    }
    current.view.destroy()
    current.file.close()
    current.view = next
    current.file = file
    file = null
    current.drawn = savedAt(current.file.entry)
    current.latest = Math.max(current.latest, current.drawn)
  } catch (error) {
    // Held, so it is not tried again on its own; moved's next look puts it on the banner.
    current.failure = error
    current.held = true
  } finally {
    file?.close()
  }
}

// ─── the picks ──────────────────────────────────────────────────────────────

// A menu can outlive its selection (or even its file). Only the invocation that still owns
// the same picks may dispatch or clear them.
function selectionEvents(current) {
  return {
    onPicks() {
      current.selectionVersion++
      if (state.current === current && current.held) showNewVersion(current)
    },
    onMenu(x, y) {
      if (state.current === current) void openMenu(current, x, y)
    },
  }
}

function selection(current) {
  const { view, entry, selectionVersion } = current
  const picks = view.picks()
  const refs = picks.map(pick => ({ file: entry, ...current.kind.refOf(pick, state.t) }))
  const active = () => state.current === current && current.view === view && current.selectionVersion === selectionVersion
  return {
    picks, refs, active,
    async send(draft) {
      if (!active() || !refs.length) return
      try {
        const result = await gugu.dispatch('', { ...(draft ? { draft: true } : {}), refs })
        if (!result?.cancelled && active()) view.clear()
      } catch (error) {
        if (active()) showBanner(fmt(state.t.failed, { e: error.message }), 'error')
      }
    },
  }
}

// The host supplies Copy, Cite, Comment and the file's links. A host action and dismissal both
// return null. Only an explicit App action can clear picks or open the recipient picker.
async function openMenu(current, x, y) {
  const { view } = current
  const { picks, refs, active, send } = selection(current)
  const items = picks.length ? [
    { id: 'dispatch', label: state.t.picksDispatch, fold: true },
    { id: 'clear', label: state.t.picksClear, fold: true },
  ] : []
  const menu = { x, y, items }
  try {
    // API 68 allows eight locations. Never silently cite only part of a larger selection.
    if (refs.length > 8) {
      items.unshift({ id: 'limit', label: state.t.tooMany, enabled: false })
    } else menu.file = { ...current.entry }
    if (menu.file && refs.length) {
      const places = refs.map(({ at, label }) => ({
        at: Object.fromEntries(Object.entries(at).map(([key, value]) => [key, String(value)])),
        label: label.length > 200 ? label.slice(0, 199) + '…' : label,
      }))
      const text = picks.map(pick => view.textOf(pick)).filter(Boolean).join('\n')
      menu.selection = { places }
      // Omit oversized clipboard text rather than copying a truncated range. The locations are complete.
      if (text && text.length <= 16 * 1024) menu.selection.text = text
      if (places.length === 1) menu.place = { at: places[0].at }
    }
    const action = await gugu.showContextMenu(menu)
    if (!active()) return
    if (action === 'dispatch') await send(false)
    if (action === 'clear') view.clear()
  } catch (error) {
    if (active()) showBanner(fmt(state.t.failed, { e: error.message }), 'error')
  }
}

// ─── a pill's place ─────────────────────────────────────────────────────────

// A pill opened this file (App 引用 pill: the `link` event a gugu link brings, `query` the pill's `at`) — one entry
// for every kind of file: held until the file is drawn, then the view finds the place; one this version lacks is said.
// The link names its file (#7257: `link.file`); the newest place wins.
function goTo(link) {
  state.place = { query: link.query, file: link.file }
  showPlace()
}

function showPlace() {
  const view = state.current?.view
  if (!state.place || !view?.reveal || state.place.file !== state.current.entry.id) return
  const { query } = state.place
  state.place = null
  // What the view says of it: at once (a deck), or once it has read what it needs (a sheet).
  const said = (shown) => {
    if (shown === true || state.current?.view !== view) return
    // Not over an error said already (the file gone): that one stays, it is not said again.
    if (!$('banner').hidden && $('banner').dataset.tone === 'error') return
    showBanner(shown === 'hidden' ? state.t.placeHidden : state.t.placeGone, 'info')
  }
  const failed = (error) => {
    if (state.current?.view === view) showBanner(fmt(state.t.failed, { e: error.message }), 'error')
  }
  try {
    const shown = view.reveal(query)
    if (typeof shown?.then === 'function') shown.then(said, failed)
    else said(shown)
  } catch (error) {
    failed(error)
  }
}

// ─── messages ───────────────────────────────────────────────────────────────

/** Draw the page (index.html starts it `reading`): what it shows is ready. */
function reveal() {
  document.body.classList.remove('reading')
}

function showMessage(text) {
  reveal()
  document.body.dataset.state = 'message'
  $('doc-message').textContent = text
}

function showBanner(message, tone, sticky = false) {
  const banner = $('banner')
  banner.hidden = false
  banner.dataset.tone = tone
  if (sticky) banner.dataset.sticky = '1'
  else delete banner.dataset.sticky
  banner.textContent = message
}

function hideBanner() {
  const banner = $('banner')
  banner.hidden = true
  delete banner.dataset.sticky
}

// ─── start ──────────────────────────────────────────────────────────────────

function start() {
  $('preview').addEventListener('contextmenu', (e) => {
    const current = state.current
    if (!current?.view || e.defaultPrevented) return
    e.preventDefault()
    // Touch views decide on release whether the hold became a drag.
    if (e.pointerType === 'touch') return
    if (e.target.closest('.xlsx-scroll, .pptx-slide')) current.view.pickAt(e.clientX, e.clientY, e.target)
    void openMenu(current, e.clientX, e.clientY)
  })
  document.addEventListener('keydown', (e) => {
    const current = state.current
    const view = current?.view
    if (!view || e.defaultPrevented || e.isComposing || !view.picks().length) return
    if (e.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return
    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      e.preventDefault()
      const rect = (view.anchor() ?? $('preview')).getBoundingClientRect()
      void openMenu(current, Math.max(0, Math.min(innerWidth - 1, rect.left + rect.width / 2)),
        Math.max(0, Math.min(innerHeight - 1, rect.top + rect.height / 2)))
    } else if (e.key === 'Escape') {
      e.preventDefault()
      view.clear()
    } else if (e.key === 'Enter' && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.target.closest?.('button, a[href], [role="button"]')) return
      e.preventDefault()
      void selection(current).send(true)
    }
  })
  gugu.onLink(goTo)
  gugu.onContextChanged((ctx) => applyContext(ctx).catch((error) => showMessage(fmt(state.t.failed, { e: error.message }))))
  gugu.getContext().then(applyContext).catch((error) => showMessage(fmt(state.t.failed, { e: error.message })))
}

start()

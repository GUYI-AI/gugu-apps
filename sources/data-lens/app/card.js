// The card: one view of a chat's data file, inside a message. Its data (ctx.widget.data) names the file, the
// query and how to draw it (lib/spec.js); the card reads the file itself, on the viewer's device, and runs the query
// there. Opened as a tab instead (no ctx.widget), it lists the chat's data files to open one.
import { cardOf, checkView } from './lib/spec.js'
import { Lens } from './lib/lens.js'
import { draw, el, show } from './lib/view.js'
import { readFile } from './lib/files.js'
import { kindOf } from './lib/kinds.js'
import { setLocale, t } from './lib/text.js'

const root = document.body

function say(text, role = 'status') {
  root.replaceChildren(el('p', { role, class: 'notice', text }))
}

function failure(error) {
  if (error?.code === 'not-found' || error?.code === 'denied') return t('gone')
  if (error?.code === 'bad-card' || error?.code === 'bad-view') return `${t('badCard')}: ${error.message}`
  return error?.message ? `${t('failed')}: ${error.message}` : t('failed')
}

async function showCard(ctx) {
  const card = cardOf(ctx.widget.data)
  const ref = { chat: ctx.chat.id, id: card.id }
  let drawn = null
  let paint = () => {}
  const stage = el('div', { class: 'stage' })
  const action = (icon, label, onclick) => el('button', { type: 'button', 'aria-label': label, title: label, onclick }, el('gugu-icon', { name: icon }))

  // The card draws the file as it is now, and again each time the chat says it changed.
  async function drawNow() {
    const { entry, content } = await readFile(ref)
    const lens = new Lens()
    let result
    try {
      await lens.load(entry.name, content, card.sheet)
      result = await lens.query(card.sql)
    } finally {
      lens.close()
    }
    const view = checkView(card.view, result.columns)
    drawn = entry.updatedAt ?? null
    const meta = [view.title ? entry.name : null, t(result.truncated ? 'firstRows' : 'rows', show(result.rows.length))].filter(Boolean)
    root.replaceChildren(el('article', { class: 'card-view', 'aria-label': view.title ?? entry.name },
      el('header', {},
        el('div', { class: 'heading' }, el('strong', { text: view.title ?? entry.name }), el('small', {}, meta.join(' · '),
          result.truncated ? el('span', { class: 'truncated', text: t('cut') }) : null)),
        action('maximize-2', t('open'), () => gugu.files.openWith({ chat: ctx.chat.id, id: card.id }).catch(report)),
        action('message-circle', t('ask'), () => gugu.dispatch(t('askDraft', entry.name, card.sql), { draft: true, to: { chat: entry.chat }, refs: [{ file: entry }] }).catch(report))),
      stage))
    paint = () => draw(stage, view, result, { width: stage.clientWidth, height: stage.clientHeight })
    paint()
  }

  say(t('loading'))
  await drawNow()
  performance.mark('data-lens:drawn')
  new ResizeObserver(() => paint()).observe(stage)
  gugu.files.onChanged?.({ chat: ctx.chat.id }, (change) => {
    const fresh = change.kind === 'entries' && change.entries?.find((e) => e.id === card.id)
    if (fresh && (fresh.updatedAt ?? null) !== drawn) drawNow().catch((error) => say(failure(error), 'alert'))
  })
}

async function showPicker(ctx) {
  const entries = (await gugu.files.list({ chat: ctx.chat.id })).filter((e) => e.type !== 'folder' && kindOf(e.name))
  if (!entries.length) {
    root.replaceChildren(el('gugu-empty', { icon: 'bar-chart-3' }, el('strong', { text: t('none') }), el('small', { text: t('noneHint') })))
    return
  }
  root.replaceChildren(el('h3', { text: t('pick') }), el('ul', { class: 'list' }, ...entries.map((entry) =>
    el('li', {}, el('button', { type: 'button', onclick: () => gugu.files.openWith(entry).catch(report) },
      el('gugu-icon', { name: 'bar-chart-3' }), el('div', {}, el('strong', { text: entry.name })))))))
}

function report(error) {
  gugu.reportError?.(failure(error))
}

try {
  const ctx = await gugu.getContext()
  setLocale(ctx.locale)
  if (ctx.widget) await showCard(ctx)
  else await showPicker(ctx)
} catch (error) {
  say(failure(error), 'alert')
}
// The card is drawn (or says why not): the host takes away the picture it kept from the last time.
gugu.ready()

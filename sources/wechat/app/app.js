import QRCode from './lib/qr.js'
import { wordsFor } from './lib/words.js'

const page = document.querySelector('#page')
const words = wordsFor((await gugu.getContext()).locale)
const send = (message) => gugu.sendToBackground(message).catch((error) => gugu.reportError(error.message))
const json = async (name) => {
  const raw = await gugu.readData(name)
  return raw ? JSON.parse(raw) : null
}

/** An element: its attributes, `on*` listeners, and children (strings are text). */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
    else if (value !== undefined && value !== false) node.setAttribute(key, value === true ? '' : value)
  }
  node.append(...children.filter((child) => child !== null && child !== false))
  return node
}
const icon = () => el('img', { src: 'icon.png', alt: '' })

/** The agent whose computer this page last put the App on, and how that stands: nothing to say once it is there. */
let there = { agentId: undefined, busy: false, failed: null }
/** An agent answers WeChat with this App's tool, so the App goes to its computer (gugu asks nothing; one here has it). */
async function putThere(agentId) {
  there = { agentId, busy: true, failed: null }
  redraw()
  const failed = await gugu.installOn({ agent: agentId }).then(() => null, (error) => error.message)
  if (there.agentId !== agentId) return
  there = { agentId, busy: false, failed }
  redraw()
}

/** gugu's own picker: any of the person's agents, on any of their computers. */
function agentPicker(chosen) {
  const picker = el('gugu-agent-picker', { value: chosen, onchange: () => {
    send({ type: 'agent', agentId: picker.value })
    putThere(picker.value)
  } })
  return [
    el('div', { class: 'line' }, el('span', {}, words.agent), picker),
    there.busy ? el('p', { class: 'muted', role: 'status' }, words.installing) : null,
    there.failed ? el('p', { role: 'alert' }, words.installFailed(there.failed)) : null,
  ].filter(Boolean)
}
const line = (label, value) => el('div', { class: 'line' }, el('span', {}, label), value)

async function confirmDisconnect() {
  const dialog = document.querySelector('#ask')
  document.querySelector('#askText').textContent = words.disconnectAsk
  document.querySelector('#askKeep').textContent = words.keep
  document.querySelector('#askGo').textContent = words.disconnect
  dialog.returnValue = ''
  dialog.showModal()
  dialog.addEventListener('close', () => { if (dialog.returnValue === 'go') send({ type: 'disconnect' }) }, { once: true })
}

function intro(chosen, state, elsewhere) {
  const failed = state.phase === 'failed'
  return [
    el('div', { class: 'stack center' }, icon(), el('h2', {}, words.title),
      failed ? el('p', { role: 'alert' }, words.failed[state.reason] ?? words.failed.protocol) : el('p', { class: 'muted' }, words.pitch)),
    elsewhere ? el('p', { class: 'muted', role: 'status' }, words.elsewhere(elsewhere)) : null,
    el('div', { class: 'card stack' }, ...agentPicker(chosen)),
    el('button', { class: 'primary', disabled: !chosen, onclick: () => send({ type: 'login' }) }, failed ? words.again : words.connect),
  ]
}

async function scanning(state) {
  const cancel = el('button', { onclick: () => send({ type: 'cancel' }) }, words.cancel)
  if (state.phase === 'loading') return [el('div', { class: 'stack center' }, el('p', { class: 'muted', role: 'status' }, words.loading), cancel)]
  if (state.phase === 'scanned') return [el('div', { class: 'stack center' }, icon(), el('p', { role: 'status' }, words.scanned), cancel)]
  if (state.phase === 'verify') {
    const code = el('input', { inputmode: 'numeric', required: true, 'aria-label': words.verify, 'aria-invalid': state.wrongCode ? 'true' : undefined })
    const form = el('form', { class: 'stack center', onsubmit: (event) => { event.preventDefault(); send({ type: 'code', code: code.value.trim() }) } },
      el('h3', {}, words.verify), state.wrongCode ? el('p', { role: 'alert' }, words.wrongCode) : null, code,
      el('div', { class: 'row' }, cancel, el('button', { class: 'primary' }, words.confirm)))
    return [form]
  }
  const canvas = el('canvas', { 'data-url': state.url })
  await QRCode.toCanvas(canvas, state.url, { width: 240, margin: 2 })
  return [el('div', { class: 'stack center' }, el('h3', {}, words.scan), canvas, el('p', { class: 'muted', role: 'status' }, words.waiting), cancel)]
}

function connected(settings, state, sent) {
  const health = { ok: words.running, retrying: words.retrying, paused: words.paused }[state.health]
  // Received by the background page, or sent by the tool.
  const latest = Math.max(state.lastAt ? Date.parse(state.lastAt) : 0, sent?.lastAt ?? 0)
  const last = latest ? el('gugu-time', { datetime: new Date(latest).toISOString() }) : el('span', { class: 'muted' }, words.none)
  return [
    el('div', { class: 'head' }, icon(), el('div', {}, el('h2', {}, state.health === 'paused' ? words.expiredTitle : words.connected),
      el('p', { class: 'muted', role: 'status' }, el('span', { class: state.health === 'ok' ? 'dot' : 'dot warn' }), health))),
    el('div', { class: 'card stack' },
      ...agentPicker(settings.agentId),
      line(words.computer, el('span', { class: 'muted' }, words.thisComputer)),
      line(words.last, last)),
    el('button', { class: 'danger', onclick: confirmDisconnect }, words.disconnect),
  ]
}

let drawing = Promise.resolve()
let shown = ''
/** The other computer WeChat is connected on, asked once the page is up: its computers answer in their own time. */
let elsewhere = null
async function lookElsewhere() {
  const answer = await gugu.callProgram('elsewhere')
  if (!answer.isError) elsewhere = JSON.parse(answer.content[0].text).label
  await redraw()
}
async function draw() {
  const state = (await json('state.json')) ?? { phase: 'idle', health: 'ok' }
  const settings = (await json('settings.json')) ?? {}
  const sent = await json('sent.json')
  // The first of this computer's to begin with. The one chosen is kept when its computer is off: ❌ another in its place.
  const chosen = settings.agentId ?? (await gugu.listAgents())[0]?.agentId
  if (chosen && !settings.agentId) await send({ type: 'agent', agentId: chosen })
  // Also once as the page opens: a newer version of the App goes to the chosen agent's computer too.
  if (chosen && there.agentId === undefined) putThere(chosen)
  // Redrawn only when something it shows moved: a number being typed stays.
  const key = JSON.stringify([state, settings, chosen, sent?.lastAt, elsewhere, there])
  if (key === shown) return
  shown = key
  const parts = state.phase === 'connected' ? connected({ ...settings, agentId: chosen }, state, sent)
    : ['loading', 'qr', 'scanned', 'verify'].includes(state.phase) ? await scanning(state)
    : intro(chosen, state, elsewhere)
  page.replaceChildren(...parts.filter(Boolean))
}
/** Asked any number of times before a drawing starts, it is that one drawing. */
let due = false
function redraw() {
  if (due) return drawing
  due = true
  drawing = drawing.then(() => { due = false; return draw() }).catch((error) => gugu.reportError(error.message))
  return drawing
}

if (typeof gugu.sendToBackground !== 'function') {
  // A phone: WeChat is scanned and carried on the computer.
  page.replaceChildren(el('div', { class: 'stack center' }, icon(), el('h2', {}, words.title), el('p', { class: 'muted' }, words.onPhone)))
} else {
  gugu.onBackgroundMessage(redraw)
  gugu.onAgentsChanged(redraw)
  await redraw()
  lookElsewhere().catch((error) => gugu.reportError(error.message))
}

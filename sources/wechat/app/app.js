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

function agentPicker(agents, chosen) {
  const select = el('select', { 'aria-label': words.agent, onchange: () => send({ type: 'agent', agentId: select.value }) },
    ...agents.map((agent) => el('option', { value: agent.agentId, selected: agent.agentId === chosen }, agent.title)))
  return el('label', { class: 'line' }, words.agent, agents.length ? select : el('span', { class: 'muted' }, words.noAgents))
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

function intro(agents, chosen, state) {
  const failed = state.phase === 'failed'
  return [
    el('div', { class: 'stack center' }, icon(), el('h2', {}, words.title),
      failed ? el('p', { role: 'alert' }, words.failed[state.reason] ?? words.failed.protocol) : el('p', { class: 'muted' }, words.pitch)),
    el('div', { class: 'card stack' }, agentPicker(agents, chosen)),
    el('button', { class: 'primary', disabled: !agents.length, onclick: () => send({ type: 'login' }) }, failed ? words.again : words.connect),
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

function connected(agents, settings, state) {
  const push = el('input', { type: 'checkbox', role: 'switch', checked: settings.push === true, onchange: () => send({ type: 'push', push: push.checked }) })
  const health = { ok: words.running, retrying: words.retrying, paused: words.paused }[state.health]
  const last = state.lastAt ? el('gugu-time', { datetime: state.lastAt }) : el('span', { class: 'muted' }, words.none)
  return [
    el('div', { class: 'head' }, icon(), el('div', {}, el('h2', {}, state.health === 'paused' ? words.expiredTitle : words.connected),
      el('p', { class: 'muted', role: 'status' }, el('span', { class: state.health === 'ok' ? 'dot' : 'dot warn' }), health))),
    el('div', { class: 'card stack' },
      agentPicker(agents, settings.agentId),
      el('label', { class: 'line' }, words.push, push),
      line(words.computer, el('span', { class: 'muted' }, words.thisComputer)),
      line(words.last, last)),
    el('button', { class: 'danger', onclick: confirmDisconnect }, words.disconnect),
  ]
}

let drawing = Promise.resolve()
let shown = ''
async function draw() {
  const state = (await json('state.json')) ?? { phase: 'idle', health: 'ok' }
  const settings = (await json('settings.json')) ?? {}
  const agents = await gugu.listAgents()
  const chosen = agents.some((agent) => agent.agentId === settings.agentId) ? settings.agentId : agents[0]?.agentId
  if (chosen && chosen !== settings.agentId && !settings.agentId) await send({ type: 'agent', agentId: chosen })
  // Redrawn only when something it shows moved: a number being typed stays.
  const key = JSON.stringify([state, settings, chosen, agents.map((agent) => [agent.agentId, agent.title])])
  if (key === shown) return
  shown = key
  const parts = state.phase === 'connected' ? connected(agents, { ...settings, agentId: chosen }, state)
    : ['loading', 'qr', 'scanned', 'verify'].includes(state.phase) ? await scanning(state)
    : intro(agents, chosen, state)
  page.replaceChildren(...parts)
}
const redraw = () => (drawing = drawing.then(draw).catch((error) => gugu.reportError(error.message)))

if (typeof gugu.sendToBackground !== 'function') {
  // A phone: WeChat is scanned and carried on the computer.
  page.replaceChildren(el('div', { class: 'stack center' }, icon(), el('h2', {}, words.title), el('p', { class: 'muted' }, words.onPhone)))
} else {
  gugu.onBackgroundMessage(redraw)
  gugu.onAgentsChanged(redraw)
  await redraw()
}

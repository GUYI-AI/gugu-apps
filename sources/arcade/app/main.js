// 联机小游戏: one page, one file per group (its chatFile). Each tab is a game module that mounts on the stage;
// how they share the file and presence is all in net.js.
import * as gomoku from './gomoku.js'
import * as snake from './snake.js'
import * as tanks from './tanks.js'
import * as bomber from './bomber.js'
import { practiceFile } from './challenges.js'
import { wordsFor } from './words.js'

const GAMES = { gomoku, snake, tanks, bomber }
const picker = document.querySelector('details')
const title = picker.querySelector('summary')
const menu = document.querySelector('#menu')
const score = document.querySelector('#score')
const end = document.querySelector('#end')
const stage = document.querySelector('#stage')
async function start() {
  const ctx = await window.gugu.getContext().catch(() => null)
  if (!ctx) return window.gugu.reportError(wordsFor(navigator.language).contextFailed)
  const t = wordsFor(ctx.locale)
  document.documentElement.lang = String(ctx.locale ?? '').startsWith('zh') ? 'zh-CN' : 'en'
  picker.querySelector('nav').setAttribute('aria-label', t.gamesLabel)
  document.title = t.app

  if (!ctx.file) {
    stage.innerHTML = `<gugu-empty icon="gamepad-2"><strong>${t.openInGroup}</strong><small>${t.openHint}</small></gugu-empty>`
    return
  }

  const f = await window.gugu.files.open(ctx.file).catch(() => null)
  if (!f) return window.gugu.reportError(t.gameFailed)
  const names = new Map((ctx.chat?.members ?? []).map((m) => [m.id, m.name]))
  const here = (id) => (id === f.presence.self.userId ? f.presence.self : f.presence.others.find((p) => p.userId === id))
  const settle = (result) => {
    end.hidden = !result
    end.replaceChildren()
    if (!result) return
    const line = document.createElement('div')
    line.append(Object.assign(document.createElement('strong'), { textContent: result.title }))
    if (result.text) line.append(' · ' + result.text)
    end.append(line)
    if (result.restart) end.append(Object.assign(document.createElement('button'), { textContent: result.restartLabel ?? t.again, onclick: result.restart }))
    if (result.challenge) end.append(Object.assign(document.createElement('button'), { textContent: result.challengeLabel, onclick: result.challenge }))
  }
  const room = { f, t, menu, score, settle, nameOf: (id) => here(id)?.name ?? names.get(id) ?? t.left }
  let current = null
  let stop = () => {}
  const show = (name, practice = false) => {
    stop()
    current = practice ? null : name
    document.body.dataset.game = name
    title.textContent = practice && name === 'gomoku' ? t.mirror : t[name]
    menu.replaceChildren()
    score.replaceChildren()
    settle(null)
    localStorage.setItem('game', name)
    f.presence.set({ game: current })
    stage.inert = false
    stage.replaceChildren()
    const classic = () => show(name)
    const train = () => show(name, true)
    const challengeLabel = t.local
    const finish = (title, text) => {
      stop()
      stop = () => {}
      stage.inert = true
      menu.replaceChildren()
      if (current) f.presence.set({ game: null })
      current = null
      settle(practice
        ? { title, text, restart: train, challengeLabel: t.classic, challenge: classic }
        : { title, text, restart: classic, challengeLabel, challenge: train })
      drawTabs()
    }
    if (practice) menu.append(Object.assign(document.createElement('button'), { textContent: t.classic, onclick: classic }))
    stop = GAMES[name].mount(stage, { ...room, f: practice ? practiceFile(f.presence.self) : f, practice, train, challengeLabel, finish })
    drawTabs()
  }
  const choices = Object.keys(GAMES).map((name) => {
    const b = document.createElement('button')
    const players = document.createElement('small')
    b.append(t[name], players)
    b.onclick = () => show(name)
    picker.querySelector('#games').append(b)
    return () => {
      const count = f.presence.others.filter((p) => p.state?.game === name).length + (name === current ? 1 : 0)
      b.setAttribute('aria-current', String(name === current))
      players.textContent = count ? t.playing(count) : ''
    }
  })
  const drawTabs = () => choices.forEach((update) => update())
  picker.addEventListener('click', (e) => {
    if (e.target.closest('button')) {
      picker.open = false
      stage.focus({ preventScroll: true })
    }
  })
  document.addEventListener('pointerdown', (e) => {
    if (!picker.contains(e.target)) picker.open = false
  })
  picker.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { picker.open = false; title.focus() }
    if (picker.open || e.key === 'Enter' || e.key === ' ') e.stopPropagation()
  })
  end.addEventListener('keydown', (e) => e.stopPropagation())
  picker.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !picker.contains(e.relatedTarget)) picker.open = false
  })
  document.querySelector('header').hidden = false
  setInterval(drawTabs, 1000)
  f.onStatus(() => { document.body.dataset.file = f.status })
  show(GAMES[localStorage.getItem('game')] ? localStorage.getItem('game') : 'snake')
}

await start()

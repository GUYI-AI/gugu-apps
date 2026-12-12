// 五子棋: turn-based, so the file is the whole game — stones keyed by cell, whose turn follows from how many.
// Presence only shows where the other player is hovering.
import { board, scoreboard, slot } from './net.js'
import { mirror, offerMirror, seriesWinner } from './challenges.js'

const N = 15, CELL = 28, PAD = CELL / 2

export const turn = (stones) => (Object.keys(stones).length % 2 ? 'w' : 'b')

/** Whether colour `c` can be taken: nobody sits there, or whoever sat there has left (`here` says who is still in). */
export const open = (seats, c, here) => !seats[c] || !here(seats[c])

/** The next game's seats: the colours swap, and whoever has left gets up. */
export const swapped = ({ b, w }, here) => Object.fromEntries([['b', w], ['w', b]].filter(([, id]) => id && here(id)))

/** Endpoints of a winning run, also recoverable from a saved board with no move order. */
function winningRun(stones, x, y) {
  const c = stones[`${x},${y}`]
  if (!c) return
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    let start = 0, end = 0
    while (stones[[x + dx * (start - 1), y + dy * (start - 1)]] === c) start--
    while (stones[[x + dx * (end + 1), y + dy * (end + 1)]] === c) end++
    if (end - start >= 4) return [start, end].map(k => [PAD + (x + dx * k) * CELL, PAD + (y + dy * k) * CELL])
  }
}

export const fiveInRow = (stones, x, y) => Boolean(winningRun(stones, x, y))

export function mount(stage, { f, t, nameOf, menu, score, settle, practice, challengeLabel, train, finish }) {
  const G = slot(f, 'gomoku', { stones: {}, seats: {}, winner: null })
  const me = () => f.presence.self.userId
  const here = (id) => id === me() || f.presence.others.some((p) => p.userId === id)
  if (practice) f.data.gomoku = mirror({ b: me(), w: me() }, 0)
  const canvas = document.createElement('canvas')
  const line = document.createElement('p')
  const actions = document.createElement('div')
  actions.id = 'actions'
  const wood = document.createElement('div')
  wood.className = 'wood'
  const surface = document.createElement('div')
  surface.append(canvas)
  wood.append(surface)
  stage.append(line, wood, actions)
  const tally = scoreboard(score)
  const letters = new Intl.Segmenter()
  const short = (id) => {
    if (!id) return t.empty
    const name = nameOf(id)
    const cutoff = [...letters.segment(name)][6]
    return cutoff ? name.slice(0, cutoff.index) + '…' : name
  }
  const colours = ['b', 'w']
  const seats = colours.map(() => document.createElement('p'))
  const controls = document.createElement('div')
  menu.append(...seats, controls)
  const { g, stop } = board(canvas, N * CELL, N * CELL, () => draw())

  const cellAt = (e) => {
    const r = canvas.getBoundingClientRect(), s = r.width / (N * CELL)
    const x = Math.floor((e.clientX - r.left) / s / CELL), y = Math.floor((e.clientY - r.top) / s / CELL)
    return x >= 0 && y >= 0 && x < N && y < N ? [x, y] : null
  }
  canvas.onpointermove = (e) => f.presence.set({ game: 'gomoku', hover: cellAt(e) })
  canvas.onclick = (e) => {
    const game = G(), at = cellAt(e), c = turn(game.stones)
    if (!at || game.winner || game.seats[c] !== me() || game.stones[at.join()]) return
    f.transact(() => {
      game.stones[at.join()] = c
      if (fiveInRow(game.stones, ...at)) game.winner = me()
      if (game.puzzle != null && game.first === undefined && (game.winner || Object.keys(game.stones).length === N * N)) {
        const next = mirror({ b: game.seats.w, w: game.seats.b }, game.puzzle, game.winner)
        if (practice && game.winner) next.moves = Object.keys(game.stones).length - Object.keys(next.stones).length
        f.data.gomoku = next
      }
    })
  }

  const button = (text, onclick) => {
    const b = document.createElement('button')
    b.textContent = text
    b.onclick = onclick
    return b
  }
  const again = () => f.transact(() => {
    f.data.gomoku = { stones: {}, seats: swapped(G().seats, here), winner: null }
  })

  const invite = () => f.transact(() => {
    const next = offerMirror(G(), me())
    if (next) f.data.gomoku = next
  })

  const stone = (x, y, c, alpha = 1) => {
    const cx = PAD + x * CELL, cy = PAD + y * CELL, r = CELL * 0.43
    const shine = g.createRadialGradient(cx - r * .42, cy - r * .54, 0, cx, cy, r * 1.1)
    shine.addColorStop(0, c === 'b' ? '#5a4940' : '#ffffff')
    shine.addColorStop(0.6, c === 'b' ? '#332720' : '#fff2d5')
    shine.addColorStop(1, c === 'b' ? '#130f10' : '#c4a47a')
    g.save()
    g.shadowColor = '#24180d80'
    g.shadowBlur = r * .32 * g.getTransform().a
    g.shadowOffsetY = g.shadowBlur * .55
    g.globalAlpha = alpha
    g.beginPath()
    g.arc(cx, cy, r, 0, Math.PI * 2)
    g.fillStyle = shine
    g.fill()
    g.restore()
  }
  let previous, last, result, controlsKey
  const draw = () => {
    const game = G()
    g.clearRect(0, 0, N * CELL, N * CELL)
    g.strokeStyle = '#583719'
    g.lineWidth = .75
    g.globalAlpha = 0.75
    for (let i = 0; i < N; i++) {
      g.beginPath(); g.moveTo(PAD, PAD + i * CELL); g.lineTo(PAD + (N - 1) * CELL, PAD + i * CELL); g.stroke()
      g.beginPath(); g.moveTo(PAD + i * CELL, PAD); g.lineTo(PAD + i * CELL, PAD + (N - 1) * CELL); g.stroke()
    }
    g.fillStyle = '#5b3d16'
    for (const [x, y] of [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]]) g.fillRect(PAD + x * CELL - 2.5, PAD + y * CELL - 2.5, 5, 5)
    g.globalAlpha = 1
    // A previously saved board has no move order. Mark only a single, observed addition.
    const entries = Object.entries(game.stones)
    if (previous && (entries.length !== previous.size || entries.some(([key, c]) => previous.get(key) !== c))) {
      last = entries.length === previous.size + 1 && [...previous].every(([k, c]) => game.stones[k] === c)
        ? entries.find(([k]) => !previous.has(k))[0] : null
    }
    previous = new Map(entries)
    let run
    for (const [key, c] of entries) {
      const [x, y] = key.split(',').map(Number)
      stone(x, y, c)
      if (game.winner) run ??= winningRun(game.stones, x, y)
      else if (last === key) {
        g.fillStyle = '#d65940'
        g.beginPath(); g.arc(PAD + x * CELL, PAD + y * CELL, 2, 0, Math.PI * 2); g.fill()
      }
    }
    if (run) {
      g.strokeStyle = '#d65940'
      g.lineWidth = 3 * devicePixelRatio / g.getTransform().a
      g.beginPath(); g.moveTo(...run[0]); g.lineTo(...run[1]); g.stroke()
    }
    for (const p of f.presence.others) if (p.state?.game === 'gomoku' && p.state.hover && !game.stones[p.state.hover.join()]) stone(...p.state.hover, turn(game.stones), 0.4)
    const c = turn(game.stones), who = (k) => (!game.seats[k] ? t.empty : here(game.seats[k]) ? nameOf(game.seats[k]) : t.gone(nameOf(game.seats[k])))
    tally([[short(game.seats.b), '#17110e'], [short(game.seats.w), '#fff2d5']])
    const done = Boolean(game.winner) || entries.length === N * N
    line.hidden = done
    line.textContent = t.move(t.colour[c]) + (game.seats[c] === me() ? t.you : '')
    colours.forEach((k, i) => {
      seats[i].textContent = t.colour[k] + t.sep + who(k) + (game.seats[k] === me() ? t.you : '')
    })
    const paired = game.seats.b && game.seats.w && game.seats.b !== game.seats.w && here(game.seats.b) && here(game.seats.w)
    const seated = game.seats.b === me() || game.seats.w === me()
    if (game.puzzle != null) {
      const second = game.first !== undefined
      const round = t.round(second ? 2 : 1) + (second ? ' · ' + t.swapped : '')
      line.textContent = (practice ? t.local + ' · ' : '') + round + ' · ' + t.move(t.colour[c])
    }
    const status = done ? JSON.stringify([game.first, game.winner, game.offer, paired, seated]) : null
    if (result !== status) {
      result = status
      const winner = seriesWinner(game.first, game.winner)
      const title = winner ? t.won(nameOf(winner)) : t.draw
      const restartLabel = game.puzzle != null ? t.classic : t.again
      if (!done) settle(null)
      else if (practice) finish(t.cleared, game.moves ? t.moves(game.moves) : title)
      else if (!paired) settle({ title, restartLabel, restart: again, challengeLabel, challenge: train })
      else if (!seated) settle({ title })
      else {
        const waiting = game.offer === me()
        settle({ title, text: waiting ? t.waiting : '', restartLabel, restart: again, challenge: invite,
          challengeLabel: waiting ? t.cancel : game.offer ? t.accept : t.invite })
      }
    }
    // Presence can change on every pointer move. Keep the buttons (and keyboard focus) until seats change.
    if (practice) return
    const reset = !done && entries.length > 0 && (game.puzzle == null || (!paired && seated))
    const key = String(game.puzzle) + colours.map(k => game.seats[k] === me() ? 'mine' : open(game.seats, k, here)).join() + reset
    if (key !== controlsKey) {
      controlsKey = key
      actions.replaceChildren()
      controls.replaceChildren()
      for (const k of game.puzzle == null ? colours : []) {
        if (game.seats[k] === me()) controls.append(button(t.stand[k], () => f.transact(() => { delete G().offer; delete G().seats[k] })))
        else if (open(game.seats, k, here)) actions.append(button(t.sit[k], () => f.transact(() => { delete G().offer; G().seats[k] = me() })))
      }
      if (reset) controls.append(button(game.puzzle == null ? t.again : t.classic, again))
    }
  }
  const offs = [f.onChange(draw)]
  if (!practice) offs.push(f.presence.onChange(draw))
  draw()
  return () => { offs.forEach((off) => off()); stop() }
}

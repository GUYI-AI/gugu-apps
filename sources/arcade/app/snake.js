// 多人贪吃蛇: my snake lives in my presence and moves on my page; the food and the best scores are in the file.
// I die when my head hits a wall, myself, or anyone's body as I see it — judged here, by me.
import { PAL, board, directions, eyes, loop, playing, scoreboard, slot } from './net.js'
import { relay, ring } from './challenges.js'

const W = 30, H = 22, CELL = 16, FOODS = 3

export const same = (a, b) => a[0] === b[0] && a[1] === b[1]
export const hits = (head, cells) => cells.some((c) => same(head, c))
export const outside = ([x, y]) => x < 0 || y < 0 || x >= W || y >= H
const anywhere = () => [Math.floor(Math.random() * W), Math.floor(Math.random() * H)]

export function mount(stage, { f, t, nameOf, menu, score: tally, settle, train, practice, challengeLabel, finish }) {
  const S = slot(f, 'snake', { food: {}, best: {} })
  const me = () => f.presence.self.userId
  const canvas = document.createElement('canvas')
  const line = document.createElement('p')
  const showScores = scoreboard(tally)
  const scores = document.createElement('ul')
  menu.append(scores, Object.assign(document.createElement('p'), { textContent: t.snakeMove }))
  stage.append(line, canvas)
  const { g, stop } = board(canvas, W * CELL, H * CELL)

  let body = null, dir = [1, 0], next = dir, score = 0
  let progress = 0, started
  const food = () => {
    const cell = anywhere()
    if (practice && hits(cell, relay)) cell[1]++
    return cell
  }
  const spawn = () => {
    settle(null)
    started = performance.now()
    progress = 0
    const [x, y] = practice ? [4, 4] : [3 + Math.floor(Math.random() * (W - 10)), 2 + Math.floor(Math.random() * (H - 4))]
    body = [[x, y], [x - 1, y], [x - 2, y]]
    dir = next = [1, 0]
    score = 0
  }
  const die = () => {
    const best = Math.max(S().best[me()] ?? 0, score)
    if (best > (S().best[me()] ?? 0)) S().best[me()] = best
    body = null
    if (practice) finish(t.finished)
    else settle({ title: t.finished, restart: spawn, challengeLabel, challenge: train })
  }
  const offKeys = directions(canvas, (d) => { if (d[0] !== -dir[0] || d[1] !== -dir[1]) next = d })
  const respawn = (e) => { if (!body && (e.type === 'click' || e.key === ' ' || e.key === 'Enter')) spawn() }
  canvas.addEventListener('click', respawn)
  addEventListener('keydown', respawn)

  const pond = g.createRadialGradient(210, 158, 0, 210, 158, 320)
  pond.addColorStop(0, '#124039')
  pond.addColorStop(1, '#04191f')
  const cell = ([x, y], color) => {
    g.fillStyle = color
    g.beginPath(); g.roundRect(x * CELL + .5, y * CELL + .5, CELL - 1, CELL - 1, 5); g.fill()
    g.fillStyle = '#ffffff66'; g.fillRect(x * CELL + 4, y * CELL + 2, 8, 1.5)
  }
  const apple = ([x, y]) => {
    g.fillStyle = '#ff5343'; g.beginPath(); g.arc((x + 0.5) * CELL, (y + 0.58) * CELL, CELL * 0.36, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#ffb3b3'; g.fillRect(x * CELL + 5, y * CELL + 6, 2, 2)
    g.fillStyle = '#a3e86c'; g.fillRect(x * CELL + 8, y * CELL + 1, 4, 3)
  }
  const snake = (cells, color) => {
    for (const c of cells) cell(c, color)
    if (cells.length > 1) eyes(g, (cells[0][0] + 0.5) * CELL, (cells[0][1] + 0.5) * CELL, [cells[0][0] - cells[1][0], cells[0][1] - cells[1][1]], CELL)
  }
  const draw = (others) => {
    g.fillStyle = pond; g.fillRect(0, 0, W * CELL, H * CELL)
    g.fillStyle = '#65958755'
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g.fillRect(x * CELL + CELL / 2 - 1, y * CELL + CELL / 2 - 1, 2, 2)
    for (const c of Object.values(S().food)) apple(c)
    if (practice) for (let i = progress; i < relay.length; i++) {
      const [x, y] = relay[i], color = i === progress ? PAL.me : '#a3e8bd88'
      if (i === progress) apple(relay[i])
      for (const r of [8, 11]) ring(g, (x + .5) * CELL, (y + .5) * CELL, r, color)
    }
    for (const p of others) snake(p.state.body ?? [], p.color || PAL.them)
    snake(body ?? [], f.presence.self.color || PAL.me)
    if (!body && performance.now() % 1000 < 600) {
      g.font = '16px "Arcade Start", monospace'; g.textAlign = 'center'; g.fillStyle = PAL.me
      g.fillText('PRESS START', W * CELL / 2, H * CELL / 2)
    }
    const hint = practice ? t.local + ' · ' + (body ? t.goal.snake : t.snakeStart) : body ? '' : t.snakeStart
    if (line.textContent !== hint) line.textContent = hint
    const live = [
      { id: me(), score: started == null ? null : score, color: f.presence.self.color || PAL.me },
      ...others.map(p => ({ id: p.userId, score: p.state.body ? p.state.score : null, color: p.color || PAL.them })),
    ]
    if (practice) {
      const points = Math.floor(progress / 2) + ' / 3'
      if (tally.textContent !== points) tally.textContent = points
    } else showScores(live.map(({ score, color }) => [score ?? '—', color]))
    const rows = live.map(({ id, score }) => `${nameOf(id)}${t.sep}${score ?? '—'}${t.sep}${t.best} ${S().best[id] ?? 0}`)
    if (scores.textContent !== rows.join('')) scores.replaceChildren(...rows.map((t) => Object.assign(document.createElement('li'), { textContent: t })))
  }

  const stopLoop = loop(f, 'snake', 10, () => {
    const others = playing(f, 'snake')
    // Fixed keys: two pages seeding or eating at once write the same key, so the file keeps exactly FOODS foods.
    for (let i = 0; i < FOODS; i++) S().food[i] ??= food()
    if (body) {
      dir = next
      const head = [body[0][0] + dir[0], body[0][1] + dir[1]]
      if (outside(head) || hits(head, body) || hits(head, others.flatMap((p) => p.state.body ?? []))) die()
      else {
        body.unshift(head)
        const eaten = Object.entries(S().food).find(([, c]) => same(c, head))
        if (practice && same(head, relay[progress])) progress++
        if (eaten) { S().food[eaten[0]] = food(); score++ }
        else body.pop()
      }
    }
    draw(others)
    if (progress === relay.length) finish(t.cleared, ((performance.now() - started) / 1000).toFixed(1) + ' s')
    return { body, score }
  })
  return () => { stopLoop(); offKeys(); stop(); removeEventListener('keydown', respawn) }
}

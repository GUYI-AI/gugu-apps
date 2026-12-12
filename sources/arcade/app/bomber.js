// 炸弹人: I walk the grid in my presence. Bombs and bricks are in the file; each page lights a bomb's fuse when the bomb
// arrives, so it bursts at the same moment for everyone give or take the link. Whoever stands in a blast judges it on
// their own page; the bomb's owner clears the bomb and the bricks it broke.
import { PAL, ages, board, brickwork, bump, directions, eyes, loop, playing, records, slot, smoother, tile } from './net.js'
import { endButton, targets, ring } from './challenges.js'

const W = 15, H = 11, CELL = 32, FUSE = 2, FLAME = 0.5, RANGE = 2, MAX_BOMBS = 2
const CORNERS = [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]]

export const pillar = (x, y) => x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1 || (x % 2 === 0 && y % 2 === 0)

/** A fresh field: bricks on about half the open cells, never next to a corner where someone starts. */
export function bricks(random = Math.random) {
  const out = {}
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!pillar(x, y) && !CORNERS.some(([cx, cy]) => Math.abs(cx - x) + Math.abs(cy - y) < 3) && random() < 0.5) out[`${x},${y}`] = 1
  }
  return out
}

/** The cells a bomb at x,y burns: out to RANGE each way, stopping at a pillar and at (and on) the first brick. */
export function blast(x, y, brick) {
  const cells = [[x, y]]
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 1; k <= RANGE; k++) {
    const c = [x + dx * k, y + dy * k]
    if (pillar(...c)) break
    cells.push(c)
    if (brick[c.join()]) break
  }
  return cells
}

export function mount(stage, room) {
  const { f, t, menu, practice } = room
  const course = () => Object.fromEntries(targets.map(key => [key, 1]))
  const B = slot(f, 'bomber', { bricks: practice ? course() : bricks(), bombs: {}, kills: {}, deaths: {} })
  const me = () => f.presence.self.userId
  const canvas = document.createElement('canvas')
  const line = document.createElement('p')
  const updateScore = !practice && records(room, t.bombScore, B, line)
  const drop = Object.assign(document.createElement('button'), { className: 'primary', textContent: t.drop })
  const fresh = Object.assign(document.createElement('button'), { textContent: t.fresh })
  if (!practice) menu.append(fresh)
  const finish = !practice && endButton(room)
  let leg = 1
  stage.append(line, canvas, drop)
  const { g, stop } = board(canvas, W * CELL, H * CELL)
  const age = ages(), smooth = smoother(3)

  let pos = practice ? CORNERS[0] : CORNERS[Math.floor(Math.random() * 4)], dead = 0, wait = 0
  const counted = new Set(), chained = new Map() // a bomb another blast reached goes off right then
  const fuse = (id) => (chained.has(id) ? FUSE + (performance.now() - chained.get(id)) / 1000 : age(id))
  const blocked = ([x, y]) => pillar(x, y) || B().bricks[`${x},${y}`] || Object.values(B().bombs).some((b) => b.x === x && b.y === y)
  const offDirs = directions(canvas, ([dx, dy]) => {
    const to = [pos[0] + dx, pos[1] + dy]
    if (!dead && wait <= 0 && !blocked(to)) { pos = to; wait = 0.12 }
  })
  // The owner clears live bombs. Don't leave one stranded by ending early.
  const ownBombs = () => Object.values(B().bombs).filter((b) => b.by === me()).length
  const place = () => {
    if (!dead && ownBombs() < MAX_BOMBS && !blocked(pos)) {
      B().bombs[crypto.randomUUID().slice(0, 8)] = { x: pos[0], y: pos[1], by: me() }
      if (finish) finish.disabled = true
    }
  }
  const space = (e) => { if (e.key === ' ') { e.preventDefault(); place() } }
  addEventListener('keydown', space)
  drop.onclick = place
  fresh.onclick = () => f.transact(() => { B().bricks = bricks(); B().bombs = {} })

  const stopLoop = loop(f, 'bomber', 15, (dt) => {
    wait -= dt
    if (dead && (dead -= dt) <= 0) { dead = 0; pos = CORNERS[Math.floor(Math.random() * 4)] }
    const flames = []
    for (const [id, b] of Object.entries(B().bombs)) {
      const t = fuse(id)
      if (t < FUSE) continue
      const cells = blast(b.x, b.y, B().bricks)
      flames.push(...cells)
      if (!dead && !counted.has(id) && cells.some(([x, y]) => x === pos[0] && y === pos[1])) {
        counted.add(id)
        dead = 3
        f.transact(() => { if (b.by !== me()) bump(B().kills, b.by); bump(B().deaths, me()) })
      }
      for (const [oid, o] of Object.entries(B().bombs)) if (fuse(oid) < FUSE && cells.some(([x, y]) => x === o.x && y === o.y)) chained.set(oid, performance.now())
      if (b.by === me() && t > FUSE + FLAME) f.transact(() => { for (const c of cells) delete B().bricks[c.join()]; delete B().bombs[id] })
    }

    const box = (x, y, color, inset) => { g.fillStyle = color; g.fillRect(x * CELL + inset, y * CELL + inset, CELL - 2 * inset, CELL - 2 * inset) }
    const player = (x, y, color) => { tile(g, x * CELL + 6, y * CELL + 6, CELL - 12, CELL - 12, color); eyes(g, (x + 0.5) * CELL, (y + 0.5) * CELL, [0, 1], 16) }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (pillar(x, y)) {
        box(x, y, '#483d37', 0)
        tile(g, x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2, PAL.stone)
      }
      else box(x, y, (x + y) % 2 ? PAL.grass : PAL.grass2, 0)
    }
    for (const k of Object.keys(B().bricks)) { const [x, y] = k.split(',').map(Number); brickwork(g, x * CELL, y * CELL, CELL, CELL) }
    if (practice) for (const key of Object.keys(B().bricks)) {
      const [x, y] = key.split(',').map(Number)
      ring(g, (x + .5) * CELL, (y + .5) * CELL, 10, '#fff')
    }
    const spark = performance.now() % 200 < 100 ? PAL.flame : PAL.fire
    for (const b of Object.values(B().bombs)) {
      const cx = (b.x + 0.5) * CELL, cy = (b.y + 0.55) * CELL
      g.fillStyle = '#111'; g.beginPath(); g.arc(cx, cy, CELL * 0.32, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#6b6f78'; g.fillRect(cx - 6, cy - 6, 3, 3)
      g.fillStyle = '#8a6a3a'; g.fillRect(cx + 4, cy - CELL * 0.4, 2, 5)
      g.fillStyle = spark; g.fillRect(cx + 3, cy - CELL * 0.48, 4, 4)
    }
    for (const [x, y] of flames) { box(x, y, PAL.fire, 2); box(x, y, PAL.flame, 9) }
    const others = playing(f, 'bomber')
    for (const p of others) if (p.state.pos) { const at = smooth(p.id, ...p.state.pos, dt); player(at.x, at.y, p.color || PAL.them) }
    if (!dead) player(...pos, f.presence.self.color || PAL.me)
    if (practice) {
      const cleared = targets.length - Object.keys(B().bricks).length
      const hint = t.local + ' · ' + leg + '/2 · ' + t.goal.bomber
      if (line.textContent !== hint) line.textContent = hint
      const points = cleared + ' / 3'
      if (room.score.textContent !== points) room.score.textContent = points
      if (dead) room.finish(t.finished, leg + '/2 · ' + cleared + '/3')
      else if (cleared === targets.length && !ownBombs() && !flames.length) {
        if (leg === 2) room.finish(t.cleared, '2 / 2')
        else { leg++; pos = CORNERS[3]; B().bricks = course() }
      }
    } else {
      if (finish.disabled && !ownBombs()) finish.disabled = false
      updateScore(others, dead)
    }
    return { pos: dead ? null : pos }
  })
  return () => { stopLoop(); offDirs(); stop(); removeEventListener('keydown', space) }
}

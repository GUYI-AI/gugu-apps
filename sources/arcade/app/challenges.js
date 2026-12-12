// A shared challenge is turn based. Only the other seat can accept a proposal,
// and only on the finished board where it was made.
const openings = [
  ['7,7 6,6 8,7 5,8 9,5 6,9 7,5 8,9', '6,7 8,6 7,8 5,7 6,5 8,8 7,9 9,7'],
  ['5,5 6,6 7,7 5,7 8,6 9,8 6,9 10,8', '7,6 6,7 8,8 5,8 6,4 7,9 9,7 10,7'],
]

export function mirror(seats, puzzle, first) {
  const stones = {}
  openings[puzzle].forEach((row, i) => {
    for (const point of row.split(' ')) stones[point] = i ? 'w' : 'b'
  })
  return { seats, stones, winner: null, puzzle, ...(first === undefined ? {} : { first }) }
}

export function offerMirror(game, me) {
  const { b, w } = game.seats
  if ((!game.winner && Object.keys(game.stones).length !== 225) || !b || !w || b === w || (me !== b && me !== w)) return
  const other = me === b ? w : b
  if (game.offer === other) return mirror({ b, w }, game.puzzle === 0 ? 1 : 0)
  if (game.offer === me) delete game.offer
  else game.offer = me
}

export const seriesWinner = (first, last) => first && last && first !== last ? null : first || last

// Local courses: all goals are known before moving. Practice never uses a remote
// clock, an opponent's presence, or a shared best score.
export const relay = [[9, 4], [20, 4], [20, 10], [20, 17], [10, 17], [5, 17]]
export const beacons = [{ x: 160, y: 45 }, { x: 315, y: 115 }, { x: 300, y: 260 }]
export const radius = 23
export const targets = ['4,1', '7,5', '10,9']

export function ring(g, x, y, radius, color, fraction = 1) {
  g.save()
  g.strokeStyle = color
  g.lineWidth = 2
  g.beginPath()
  g.arc(x, y, radius, -Math.PI / 2, 2 * Math.PI * fraction - Math.PI / 2)
  g.stroke()
  g.restore()
}

// Reuse the same movement, collision, input and drawing code with a throwaway
// board. Nothing on this side of the boundary can alter the group or publish.
export function practiceFile(self) {
  let redraw
  return {
    data: {},
    presence: { self: { userId: self.userId, color: self.color }, others: [], set() {} },
    transact(write) { write(); redraw?.() },
    onChange(fn) { redraw = fn; return () => { redraw = null } },
  }
}

export function endButton(room) {
  const b = document.createElement('button')
  b.textContent = room.t.finish
  b.onclick = () => room.finish(room.t.finished, room.score.textContent)
  room.menu.append(b)
  return b
}

import test from 'node:test'
import assert from 'node:assert/strict'
import { fiveInRow, turn } from '../app/gomoku.js'
import { outside } from '../app/snake.js'
import { inWall } from '../app/tanks.js'
import { pillar } from '../app/bomber.js'
import { beacons, mirror, offerMirror, practiceFile, radius, relay, seriesWinner, targets } from '../app/challenges.js'
import { slot } from '../app/net.js'

const seats = { b: 'ann', w: 'bo' }

test('a live game, one vote, a repeated click or an observer cannot start a shared mirror', () => {
  const game = { seats, stones: { '7,7': 'b' }, winner: null }
  assert.equal(offerMirror(game, 'ann'), undefined)
  assert.equal(game.offer, undefined)
  game.winner = 'ann'
  assert.equal(offerMirror(game, 'ann'), undefined)
  assert.equal(offerMirror(game, 'observer'), undefined)
  assert.equal(game.offer, 'ann')
  assert.equal(offerMirror(game, 'ann'), undefined)
  assert.equal(game.offer, undefined)
  offerMirror(game, 'bo')
  assert.deepEqual(offerMirror(game, 'ann'), mirror(seats, 0))
  assert.deepEqual(game.stones, { '7,7': 'b' })
  const solo = { ...game, seats: { b: 'ann', w: 'ann' } }
  assert.equal(offerMirror(solo, 'ann'), undefined)
})

test('both openings are balanced and contain neither five nor an immediate winning move', () => {
  for (const n of [0, 1]) {
    const { stones } = mirror(seats, n)
    assert.equal(turn(stones), 'b')
    assert.equal(Object.values(stones).filter(c => c === 'b').length * 2, Object.keys(stones).length)
    assert.deepEqual(mirror({ b: 'bo', w: 'ann' }, n, null).stones, stones)
    for (let x = 0; x < 15; x++) for (let y = 0; y < 15; y++) {
      if (stones[[x, y]]) assert.equal(fiveInRow(stones, x, y), false)
      else for (const color of ['b', 'w']) assert.equal(fiveInRow({ ...stones, [[x, y]]: color }, x, y), false)
    }
  }
})

test('mirror compares wins by player, not by colour', () => {
  assert.equal(seriesWinner('ann', 'bo'), null)
  assert.equal(seriesWinner('bo', 'bo'), 'bo')
  assert.equal(seriesWinner(null, 'ann'), 'ann')
  assert.equal(seriesWinner('bo', null), 'bo')
  assert.equal(seriesWinner(null, null), null)
})

test('relay pairs, beacon circles and target bricks stay on open ground', () => {
  assert.equal(new Set(relay.map(String)).size, 6)
  assert.ok(relay.every(point => !outside(point)))
  assert.equal(beacons.length, 3)
  assert.ok(beacons.every(p => !inWall(p.x, p.y, radius + 4)))
  assert.equal(targets.length, 3)
  assert.ok(targets.every(key => !pillar(...key.split(',').map(Number))))
})

test('practice is per attempt, with no shared score writes or presence frames', () => {
  const self = { userId: 'ann', state: { game: null } }
  const one = practiceFile(self), two = practiceFile(self)
  const field = slot(one, 'snake', { best: {} })
  one.transact(() => { field().best.ann = 18 })
  one.presence.set({ game: 'snake', score: 18 })
  assert.equal(self.state.game, null)
  assert.deepEqual(two.data, {})
  assert.deepEqual(one.presence.others, [])
})

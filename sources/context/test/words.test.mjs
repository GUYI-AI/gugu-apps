import test from 'node:test'
import assert from 'node:assert/strict'
import { LANGUAGES, wordsFor } from '../app/words.js'

const { zh: ZH, en: EN } = LANGUAGES
const CJK = /[　-〿一-鿿＀-￯]/

// Same keys at every level, same kind of value, same number of parameters for each function.
function shape(value) {
  if (typeof value === 'function') return `function/${value.length}`
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map((key) => [key, shape(value[key])]))
  return typeof value
}
function strings(value) {
  if (typeof value === 'string') return [value]
  if (typeof value === 'function') return [String(value(...Array(value.length).fill(2)))]
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings)
  return []
}

test('the zh and en tables have the same shape, and en has no Chinese', () => {
  assert.deepEqual(shape(EN), shape(ZH))
  assert.deepEqual(strings(EN).filter((text) => CJK.test(text)), [])
  assert.equal(wordsFor('zh'), ZH)
  assert.equal(wordsFor('en'), EN)
})

test('the page never calls what is written "capacity"', () => {
  assert.deepEqual(strings(ZH).filter((text) => text.includes('容量')), [])
  assert.deepEqual(strings(EN).filter((text) => /capacity/i.test(text)), [])
})

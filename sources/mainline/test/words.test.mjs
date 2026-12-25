import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { WORDS, wordsFor } from '../app/lib/words.js'

const HAN = /\p{Script=Han}/u
const app = (file) => readFileSync(new URL(`../app/${file}`, import.meta.url), 'utf8')
const shape = (value) => typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)])) : typeof value === 'function' ? value.length : typeof value

test('both languages have the same words, and English has no Chinese in it', () => {
  assert.deepEqual(shape(WORDS.en), shape(WORDS.zh))
  assert.doesNotMatch(app('lib/words.js').split('\n  en: {')[1], HAN)
  assert.equal(wordsFor('zh-CN'), WORDS.zh); assert.equal(wordsFor('en-US'), WORDS.en); assert.equal(wordsFor(undefined), WORDS.en)
})

test('the page writes nothing outside that table, and asks for nothing missing from it', () => {
  for (const file of ['app.js', 'background.js', 'main.html', 'background.html']) {
    const code = app(file).replace(/^\s*\/\/.*$/gm, '')
    assert.doesNotMatch(code, HAN, file)
    for (const [, key] of code.matchAll(/\bt\.(\w+)/g)) assert.ok(key in WORDS.en, `${file}: ${key}`)
  }
})

test('a reminder names the lines and the tool in both languages', () => {
  assert.match(WORDS.zh.reminder(['甲', '乙']), /mainline__line 更新「甲」「乙」这条线/)
  assert.match(WORDS.en.reminder(['A', 'B']), /“A”, “B” with mainline__line/)
  assert.equal(WORDS.en.stoppedWhy(['gugu#1']), '1 PR ahead of it is not merged: gugu#1. Move it first. · ')
  assert.match(WORDS.en.stoppedWhy(['gugu#1', 'gugu#2']), /^2 PRs ahead of it are not merged: gugu#1, gugu#2\./)
})

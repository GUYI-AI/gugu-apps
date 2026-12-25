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
  for (const file of ['app.js', 'start.js', 'main.html']) {
    // the one name that stays: the folder the loop agent reads descriptions from
    const code = app(file).replace(/\/\/ .*$/gm, '').replace("const SKILLS = '代码问题/skills'", '')
    assert.doesNotMatch(code, HAN, file)
    for (const [, key] of code.matchAll(/(?<!\/)\bwords\.(\w+)/g)) assert.ok(key in WORDS.en, `${file}: ${key}`)
  }
})

test('a new category’s description starts with its name in both languages', () => {
  assert.match(WORDS.zh.template('重复的状态源'), /^# 重复的状态源\n\n\*\*这类问题是什么\*\*：\n/)
  assert.match(WORDS.en.template('Duplicate state'), /^# Duplicate state\n\n\*\*What this problem is\*\*:\n/)
})

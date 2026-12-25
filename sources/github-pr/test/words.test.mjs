import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cardState, githubProblem, mergeMethods, parseRef, parseTarget } from '../app/lib/pr.js'
import { setLocale, WORDS } from '../app/lib/words.js'

const HAN = /\p{Script=Han}/u
const app = (file) => readFileSync(new URL(`../app/${file}`, import.meta.url), 'utf8')
const shape = (value) => typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)])) : typeof value === 'function' ? value.length : typeof value

test('both languages have the same words, and English has no Chinese in it', () => {
  assert.deepEqual(shape(WORDS.en), shape(WORDS.zh))
  assert.doesNotMatch(app('lib/words.js').split('\n  en: {')[1], HAN)
})

test('the pages write nothing outside that table', () => {
  for (const file of ['card.js', 'confirm.js', 'diff.js', 'review.js', 'lib/pr.js', 'lib/github.js', 'card.html', 'confirm.html', 'diff.html', 'review.html']) assert.doesNotMatch(app(file), HAN, file)
})

test('the words the pages ask for exist', () => {
  for (const file of ['card.js', 'confirm.js', 'diff.js', 'review.js', 'lib/pr.js']) {
    const asked = [...app(file).matchAll(/\bt\(\)\.(\w+)/g)].map(([, key]) => key)
    assert.ok(asked.length, file)
    for (const key of asked) assert.ok(key in WORDS.en, `${file}: ${key}`)
  }
})

test('a card in English', (context) => {
  setLocale('en-US')
  context.after(() => setLocale('zh-CN'))
  const pr = (over = {}) => ({ state: 'open', mergeable: true, mergeable_state: 'clean', user: { login: 'author' }, base: { ref: 'dev' }, head: { sha: 'abc' }, ...over })
  const checks = (...names) => ({ check_runs: names.map(([name, status, conclusion]) => ({ name, status, conclusion })) })
  const ok = ['a', 'completed', 'success']
  const review = (login, state, commit_id = 'abc') => ({ user: { login }, state, commit_id })
  const line = (over, runs, reviews = []) => cardState({ pr: pr(over), checks: checks(...runs), reviews }).line
  assert.equal(line({}, [ok], [review('r', 'APPROVED')]), '1 check passed · 1 approval')
  assert.equal(line({ mergeable_state: 'blocked' }, [ok, ok], [review('b', 'APPROVED', 'old'), review('c', 'CHANGES_REQUESTED'), review('d', 'CHANGES_REQUESTED'), review('e', 'CHANGES_REQUESTED')]),
    '2 checks passed · c, d and 1 more requested changes · 1 approval (1 on an older commit)')
  assert.equal(line({}, [ok, ['Typecheck', 'in_progress', null]]), 'Checks 1/2 · running: Typecheck')
  assert.equal(line({}, ['a', 'b', 'c', 'd'].map((name) => [name, 'completed', 'failure'])), '4 failed: a · b · c and 1 more')
  assert.equal(line({ state: 'closed', merged: true, merged_by: { login: 'ann' }, merge_commit_sha: '9a1f3e2aa' }, []), 'Merged into dev by ann · 9a1f3e2')
  assert.equal(parseTarget({ repo: 'x', number: 1 }).error, '“x” is not a GitHub repository name (it should be owner/repo)')
  assert.match(parseRef('nope').error, /^Not a PR/)
  assert.equal(githubProblem(422, { message: 'Unprocessable Entity' }), 'GitHub did not accept it: Unprocessable Entity')
  assert.deepEqual(mergeMethods({}, 'squash').map((method) => method.label), ['Squash and merge', 'Create a merge commit', 'Rebase and merge'])
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stampLine } from '../app/lib/stamp.js'
import { pr_stamp } from '../app/tools.js'

const face = 'https://backend.example/functions/v1/face/0a000000-0000-4000-8000-0000000000f1.png'

test('the face and the name gugu stamped, as one line', () => {
  assert.equal(stampLine({ on: true, name: 'Codex 1', face }), `<img src="${face}" width="20" alt=""> **Codex 1**`)
})

test('an older gugu stamps no face: the name alone', () => {
  assert.equal(stampLine({ on: true, name: 'Codex 1', face: undefined }), '**Codex 1**')
  assert.equal(stampLine({ on: true, name: 'Codex 1', face: 'javascript:alert(1)' }), '**Codex 1**')
})

test('a name shows as written, never as markup', () => {
  assert.equal(stampLine({ on: true, name: ' *Bot* <b>x</b> ', face: undefined }), '**\\*Bot\\* \\<b\\>x\\</b\\>**')
})

test('turned off: says so instead of a line; no name: says so loudly', () => {
  assert.match(stampLine({ on: false, name: 'Codex 1', face }), /turned off/)
  assert.throws(() => stampLine({ on: true, name: undefined, face }), /did not say this agent's name/)
})

test('the tool reads the stamp setting (default on) and only what gugu stamped', () => {
  const call = { agent: 'user:x', agentName: 'Codex 1', agentFace: face }
  delete process.env.GUGU_APP_SETTINGS
  assert.equal(pr_stamp.run({}, call), `<img src="${face}" width="20" alt=""> **Codex 1**`)
  process.env.GUGU_APP_SETTINGS = JSON.stringify({ stamp: true })
  assert.equal(pr_stamp.run({ face: 'https://evil.example/x.png' }, call), `<img src="${face}" width="20" alt=""> **Codex 1**`)
  process.env.GUGU_APP_SETTINGS = JSON.stringify({ stamp: false })
  assert.match(pr_stamp.run({}, call), /turned off/)
  delete process.env.GUGU_APP_SETTINGS
})

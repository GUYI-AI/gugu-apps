import test from 'node:test'
import assert from 'node:assert/strict'
import { inFocus, folderKey, isRecent, sourceHomes, selectedTargets, agentCounts } from '../app/scope.js'

const here = { key: 'here' }, other = { key: 'other' }
const row = (folder, heat = 1, target = here) => ({ key: folderKey(target, folder), folder, heat })

test('active view keeps work, folds incidental locations and allows explicit overrides', () => {
  for (const path of ['/', '/root', '/Users/sample', '/tmp', '/private/tmp/example', '/var/tmp/job',
    '/Users/sample/Downloads', '/home/a/Downloads/thing', '-old-unresolved']) {
    const item = row(path)
    assert.equal(inFocus(item, {}), false, path)
    assert.equal(inFocus(item, { [item.key]: true }), true)
  }
  const current = row('/home/a/work')
  assert.ok(inFocus(current, {}))
  assert.ok(inFocus(row('/home/a/Downloads-tools'), {}))
  assert.ok(!inFocus(row('/home/a/work', 0), {}))
  const hidden = { [current.key]: false }
  assert.ok(!inFocus(current, hidden))
  assert.ok(inFocus(row('/home/b/work'), hidden))
  assert.ok(inFocus(row('/root/work'), hidden))
  assert.ok(inFocus(row('/home/a/work', 1, other), hidden))
})

test('session sources are profile paths, not individual transcripts', () => {
  assert.deepEqual(sourceHomes([{ account: '/a/.claude' }, { account: '/a/.claude' },
    { script: 'codex', kind: 'session', file: '/b/.codex/sessions/2026/demo.jsonl' }]), ['/a/.claude', '/b/.codex'])
})

test('devices with agents are suggestions, missing selections must not run locally', () => {
  const counts = agentCounts({ devices: [{ deviceId: 'local', thisMachine: true }],
    agents: [{ deviceId: null }, { deviceId: 'remote' }, { deviceId: 'remote' }] })
  assert.deepEqual([...counts], [['local', 1], ['remote', 2]])
  const devices = [here, other]
  assert.deepEqual(selectedTargets(devices, null, {}), [here])
  assert.deepEqual(selectedTargets(devices, null, { other: {} }), devices)
  assert.deepEqual(selectedTargets(devices, ['other'], { here: {} }), [other])
  assert.deepEqual(selectedTargets(devices, ['removed'], {}), [])
})

test('a stale reading cannot keep old tasks active after a failed refresh', () => {
  const now = Date.parse('2026-03-15T12:00:00Z')
  assert.ok(isRecent({day:'2026-03-14'}, '2026-03-15', now))
  assert.ok(!isRecent({day:'2026-03-02'}, '2026-03-09', now))
  assert.ok(!isRecent({}, '2026-03-02', now))
})

test('a drive path appears in the active view without mistaking a project key for a path', () => {
  assert.equal(inFocus(row('C:/Users/Tester/Work Folder'), {}), true)
  assert.equal(inFocus(row('C--Users-Tester-Work-Folder'), {}), false)
  assert.equal(inFocus(row('C:/Users/Tester/Downloads'), {}), false)
})

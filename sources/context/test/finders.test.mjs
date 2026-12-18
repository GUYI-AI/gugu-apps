import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { spawnSync } from 'node:child_process'

const finder = (name) => fs.readFile(new URL(`../app/finders/${name}.sh`, import.meta.url), 'utf8')
// As the page joins them and the host runs them: the finder, then the counting, through `bash -s`.
async function run(name, home, cwd = home) {
  const whole = `{\n${await finder(name)}\n} | {\n${await finder('stats')}\n}\n`
  const done = spawnSync('bash', ['-s'], { input: whole, cwd, env: { PATH: process.env.PATH, HOME: home }, encoding: 'utf8' })
  assert.equal(done.status, 0, done.stderr)
  return done.stdout.split('\n').filter(Boolean).map((line) => line.split('\t'))
}
const put = async (file, text) => { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, text) }
const home = () => fs.mkdtemp(path.join(os.tmpdir(), 'context-finders-'))

test('Claude Code: rules, memory index and folder, sessions, and the folder a session started in', async () => {
  const dir = await home(), work = path.join(dir, 'work'), record = path.join(dir, '.claude/projects', work.replace(/[^A-Za-z0-9]/g, '-'))
  await put(path.join(dir, '.claude/CLAUDE.md'), 'global\n')
  await put(path.join(work, 'CLAUDE.md'), 'one\ntwo\n')
  await put(path.join(record, 'memory/MEMORY.md'), '- 记忆\n- two\n')
  await put(path.join(record, 'memory/note.md'), 'note\n')
  await put(path.join(record, 'a.jsonl'), `${JSON.stringify({ cwd: work })}\n{"usage":{"input_tokens":3,"cache_creation_input_tokens":40,"cache_read_input_tokens":500}}\n`)
  const rows = await run('claude-code', dir)
  assert.ok(rows.every((cells) => cells.length === 7), 'seven columns in every row')
  const of = (kind) => rows.filter((cells) => cells[0] === kind)
  assert.deepEqual(rows.map((cells) => cells[0]).sort(), ['folder', 'folder-rule', 'global-rule', 'latest-session', 'memory-folder', 'memory-index', 'session'])
  assert.equal(of('folder')[0][1], work)
  assert.deepEqual(of('folder-rule')[0].slice(1, 4), [path.join(work, 'CLAUDE.md'), '8', '2'])
  assert.equal(of('latest-session')[0][6], '543')
  // Two files of the memory folder, their bytes together.
  assert.deepEqual(of('memory-folder')[0].slice(2, 4), ['20', '2'])
  // Characters, not bytes, when the machine has a UTF-8 locale; "?" when it has none.
  const [, , bytes, lines, chars] = of('memory-index')[0]
  assert.deepEqual([bytes, lines], ['15', '2'])
  assert.ok(chars === '11' || chars === '?', chars)
})

test('Claude Code: the config dirs Gugu runs Claude with, on a desktop and on a gugu server', async () => {
  const dir = await home(), work = path.join(dir, 'work'), slug = work.replace(/[^A-Za-z0-9]/g, '-')
  await fs.mkdir(work, { recursive: true })
  const roots = ['.gugu-beta/agent-homes/claude/.claude', '.gugu-server-beta/account/home/agent-homes/claude/.claude'].map((one) => path.join(dir, one))
  for (const root of roots) await put(path.join(root, 'projects', slug, 'a.jsonl'), `${JSON.stringify({ cwd: work })}\n`)
  const rows = await run('claude-code', dir)
  assert.deepEqual(rows.filter((cells) => cells[0] === 'latest-session').map((cells) => cells[1]).sort(), roots.map((root) => path.join(root, 'projects', slug, 'a.jsonl')).sort())
  assert.deepEqual(rows.filter((cells) => cells[0] === 'folder').map((cells) => cells[1]), [work])
})

test('a machine with no agent data prints nothing, wherever the script starts', async () => {
  const dir = await home(), elsewhere = path.join(dir, 'elsewhere')
  await put(path.join(elsewhere, 'CLAUDE.md'), 'not asked for\n')
  assert.deepEqual(await run('claude-code', dir, elsewhere), [])
  assert.deepEqual(await run('codex', dir, elsewhere), [])
})

test('Codex: the global rules, and AGENTS.md from the repository root down to where a session started', async () => {
  const dir = await home(), repo = path.join(dir, 'repo'), inner = path.join(repo, 'a/b')
  await put(path.join(dir, '.codex/AGENTS.md'), 'global\n')
  await put(path.join(repo, '.git/HEAD'), 'ref\n')
  await put(path.join(repo, 'AGENTS.md'), 'root\n')
  await put(path.join(inner, 'AGENTS.md'), 'inner\n')
  await put(path.join(dir, 'AGENTS.md'), 'above the repository: not read\n')
  await put(path.join(dir, '.codex/sessions/2026/s.jsonl'), `{"type":"session_meta","payload":{"cwd":"${inner}"}}\n`)
  const rows = await run('codex', dir)
  assert.deepEqual(rows.filter((cells) => cells[0] === 'folder-rule').map((cells) => cells[1]).sort(), [path.join(repo, 'AGENTS.md'), path.join(inner, 'AGENTS.md')])
  assert.deepEqual(rows.filter((cells) => cells[0] === 'global-rule').map((cells) => cells[1]), [path.join(dir, '.codex/AGENTS.md')])
})

test('no finder names a machine or a way to reach one', async () => {
  for (const name of ['claude-code', 'codex', 'stats']) assert.doesNotMatch(await finder(name), /\bssh\b|\bscp\b|tunnel|curl|wget/)
})

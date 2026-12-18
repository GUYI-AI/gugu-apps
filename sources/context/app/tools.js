// Context's tools, for agents. The page reads and writes the same data folder itself; nothing here runs a finder
// script (the host does, after the person enables it) and nothing here changes a file outside this folder.
import fs from 'node:fs/promises'
import path from 'node:path'

const dataDir = () => { const value = process.env.GUGU_EXTENSION_DATA_DIR; if (!value) throw new Error('The host gave no data folder'); return value }
const object = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false })
const text = { type: 'string' }
// A folder as Claude Code names its record of it: every character that is not a letter or digit becomes "-".
const slug = (folder) => folder.replace(/[^A-Za-z0-9]/g, '-')
const readJson = async (file, otherwise) => { try { return JSON.parse(await fs.readFile(path.join(dataDir(), file), 'utf8')) } catch (error) { if (error.code === 'ENOENT') return otherwise; throw error } }
const writeJson = async (file, value) => {
  const target = path.join(dataDir(), file)
  await fs.mkdir(path.dirname(target), { recursive: true })
  await fs.writeFile(target, `${JSON.stringify(value, null, 2)}\n`)
}
const list = async (dir) => { try { return (await fs.readdir(path.join(dataDir(), dir))).filter((name) => name.endsWith('.json')) } catch (error) { if (error.code === 'ENOENT') return []; throw error } }

// @@@data-on-its-machine - a tool keeps what it saves on the machine it runs on, which is the machine of the folder the
// agent read. The page reads each machine's own (read with no folder), so no caller names a machine.
export const read = {
  description: 'What Context holds on this computer: the finder scripts (those that come with the App and those an agent wrote), the files the scripts last found here (kind, path, bytes, lines, characters, day, tokens), and the findings of one folder when you name it.',
  inputSchema: object({ folder: { ...text, description: 'Absolute path of the folder whose findings you want.' } }), annotations: { readOnlyHint: true },
  async run({ folder } = {}) {
    const saved = await Promise.all((await list('scripts')).map((name) => readJson(`scripts/${name}`)))
    // The two that come with the App, unless an agent saved one of the same id over it.
    const bundled = await Promise.all([['claude-code', 'Claude Code'], ['codex', 'Codex']].filter(([id]) => !saved.some((one) => one.id === id))
      .map(async ([id, name]) => ({ id, name, script: await fs.readFile(new URL(`finders/${id}.sh`, import.meta.url), 'utf8'), bundled: true })))
    const scripts = [...bundled, ...saved]
    const files = (await Promise.all((await list('readings/here')).map((name) => readJson(`readings/here/${name}`)))).flatMap((reading) => reading.rows ?? [])
    // No folder: every folder's findings here (the page asks a machine for its list).
    const findings = folder ? await readJson(`findings/${slug(folder)}.json`, null) : (await Promise.all((await list('findings')).map((name) => readJson(`findings/${name}`, null)))).filter(Boolean)
    return { scripts, files, findings }
  },
}

export const script_save = {
  description: 'Save a finder script for one kind of agent. It is bash, prints one "kind<TAB>path" per line and nothing else, and never names a machine, ssh or a tunnel: where it runs is the person\'s pick. It does not run until the person reads it and enables it on the page; a changed script waits again.',
  inputSchema: object({ id: { ...text, pattern: '^[a-z][a-z0-9-]{0,31}$', description: 'Short name of the agent kind, such as gemini.' }, name: { ...text, maxLength: 40 }, script: { ...text, maxLength: 60000 } }, ['id', 'name', 'script']),
  async run({ id, name, script }, call) {
    await writeJson(`scripts/${id}.json`, { id, name, script: script.endsWith('\n') ? script : `${script}\n`, by: call?.agent ?? null, at: new Date().toISOString() })
    return { saved: id, next: 'The person enables it on the Pipelines page.' }
  },
}

const item = object({
  id: text, kind: { enum: ['replaced', 'unused', 'same'], description: 'replaced: an old rule a newer one overrides. unused: memory nobody opened lately. same: two that say one thing, or contradict.' },
  title: { ...text, maxLength: 120 }, sources: { type: 'array', maxItems: 4, items: object({ file: text, when: text, quote: { ...text, maxLength: 600 } }, ['file', 'quote']) },
  why: { ...text, maxLength: 600 }, fix: { ...text, maxLength: 600 }, state: { enum: ['waiting', 'fixed'] }, snapshot: text,
}, ['id', 'kind', 'title', 'sources', 'why', 'fix'])

export const findings_save = {
  description: 'Write what you found reading a folder\'s rules and memory. status "checking" with a step while you read (the page shows it); "done" with every item, each saying where the original text is, why it counts and how to fix it; "failed" with a note. After the person presses Fix on an item and you changed the files, save again with that item\'s state "fixed" and the snapshot folder.',
  inputSchema: object({ folder: { ...text, description: 'Absolute path of the folder.' }, status: { enum: ['checking', 'done', 'failed'] }, step: { ...text, maxLength: 120 }, note: { ...text, maxLength: 300 }, read: { type: 'integer', minimum: 0, description: 'How many files you read.' }, tokens: { type: 'integer', minimum: 0 }, items: { type: 'array', maxItems: 60, items: item } }, ['folder', 'status']),
  async run({ folder, ...finding }, call) {
    const file = `findings/${slug(folder)}.json`
    const before = await readJson(file, {})
    await writeJson(file, { ...before, ...finding, folder, by: call?.agent ?? before.by ?? null, at: new Date().toISOString() })
    return { saved: file }
  },
}

export const snapshot = {
  description: 'Copy files as they are now into Context\'s data folder, before you change them. Returns the snapshot folder; give it to findings_save. Earlier snapshots are never removed.',
  inputSchema: object({ files: { type: 'array', minItems: 1, maxItems: 200, items: text } }, ['files']),
  async run({ files }) {
    const name = new Date().toISOString().replace(/[:.]/g, '-')
    const dir = path.join(dataDir(), 'snapshots', name)
    await fs.mkdir(dir, { recursive: true })
    const kept = []
    for (const [index, file] of files.entries()) {
      const copy = `${String(index + 1).padStart(3, '0')}-${path.basename(file)}`
      await fs.copyFile(file, path.join(dir, copy))
      kept.push({ file, copy })
    }
    await fs.writeFile(path.join(dir, 'snapshot.json'), `${JSON.stringify({ at: new Date().toISOString(), files: kept }, null, 2)}\n`)
    return { snapshot: `snapshots/${name}`, files: kept.length }
  },
}

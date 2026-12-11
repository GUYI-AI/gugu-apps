import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
import * as tools from '../bundle/tools.js'
import { createFiles, CHAT } from './fixture.js'

const host = process.env.GUGU_TEST_CHECKOUT
if (!host) throw new Error('Set GUGU_TEST_CHECKOUT to a local Gugu checkout with built-in test dependencies.')
const requireFrom = createRequire(join(host, 'package.json'))
export const hostRead = (path: string) => readFile(join(host, path), 'utf8')
const hostImport = (path: string) => import(pathToFileURL(join(host, path)).href)
const runtime = 'apps/desktop/src/session/app-runtime/'
const contracts = 'apps/desktop/src/session/shared/extensions/'

export async function officialStore() {
  const { mapProxy } = await hostImport(runtime + 'json-proxy.ts')
  const { Doc } = requireFrom('yjs')
  const store = createFiles((seed, onChange) => {
    const doc = new Doc()
    const root = doc.getMap('root')
    const base = mapProxy(root, () => true)
    doc.transact(() => { Object.assign(base, seed) })
    root.observeDeep(onChange)
    return { data: (readOnly: boolean) => readOnly ? mapProxy(root, () => false) : base,
      toJSON: () => root.toJSON(), transact: (fn: () => void) => doc.transact(fn) }
  })
  ;(globalThis as any).gugu = { files: store.files }
  const { serveTools, toolsOf } = await hostImport(runtime + 'tools-host.ts')
  const { Client } = requireFrom('@modelcontextprotocol/sdk/client/index.js')
  const { InMemoryTransport } = requireFrom('@modelcontextprotocol/sdk/inMemory.js')
  const [client, server] = InMemoryTransport.createLinkedPair()
  const session = await serveTools(toolsOf(tools, 'tools.js'), server, { name: 'support-cockpit', version: '0.1.0' })
  const agent = new Client({ name: 'isolated-support-fixture', version: '0.1.0' })
  await agent.connect(client)
  async function call(name: string, args: Record<string, unknown>, caller?: {agent:string;agentName:string}) {
    const _meta = caller ? { 'gugu/agent': caller.agent, 'gugu/agentName': caller.agentName } : {}
    const result = await agent.callTool({ name, arguments: args, _meta })
    if (result.isError) throw new Error(result.content[0].text)
    return JSON.parse(result.content[0].text)
  }
  return { store, call,
    list: (args: Record<string, unknown>, caller: {agent:string;agentName:string}) => call('list', { chat_id: CHAT, ...args }, caller),
    toolNames: async () => (await agent.listTools()).tools.map((tool: {name:string}) => tool.name).sort(),
    close: async () => { await agent.close(); await session.close() },
  }
}

export async function validateOfficialManifest() {
  const { safeParseExtensionManifest, isConfinedToolProgram, opensInChats } = await hostImport(contracts + 'manifest.ts')
  const { bundleProblems } = await hostImport(contracts + 'bundle-checks.ts')
  const manifest = JSON.parse(await readFile('bundle/manifest.json', 'utf8'))
  const valid = safeParseExtensionManifest(manifest)
  assert.equal(valid.ok, true, valid.issues?.join('\n'))
  assert.ok(opensInChats(valid.manifest))
  assert.ok(isConfinedToolProgram(valid.manifest.apiVersion, valid.manifest.contributes.mcpServers[0]))
  const negative = safeParseExtensionManifest({ ...manifest, id: 'bad.dot', apiVersion: 999 })
  assert.equal(negative.ok, false)
  assert.match(negative.issues.join('\n'), /apiVersion/)
  assert.match(negative.issues.join('\n'), /id/)
  assert.deepEqual(manifest.permissions.capabilities.slice().sort(), ['agents:tools', 'files:read', 'files:write'])
  assert.equal(manifest.permissions.network, undefined)
  const entries = await Promise.all((await readdir('bundle', { withFileTypes: true })).map(async entry => ({
    path: entry.name, kind: entry.isSymbolicLink() ? 'link' : entry.isDirectory() ? 'directory' : 'file',
    bytes: entry.isFile() ? (await stat(join('bundle', entry.name))).size : 0
  })))
  assert.deepEqual(bundleProblems(entries), [])
  for (const file of [manifest.entry, ...manifest.contributes.tabs.map(tab => tab.entry), manifest.contributes.mcpServers[0].tools]) {
    assert.ok(entries.some(entry => entry.path === file && entry.kind === 'file'), 'manifest entry is missing: ' + file)
  }
}

export async function officialPalette() {
  const { appPaletteCss } = await hostImport(runtime + 'ui/app-palette.mjs')
  return appPaletteCss(await hostRead('apps/desktop/src/styles/tokens.css')) + await hostRead(runtime + 'ui/ui.css')
}
export function officialBrowser() { return requireFrom('playwright').chromium }

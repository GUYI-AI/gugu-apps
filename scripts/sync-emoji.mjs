// The animated emoji the clients load from the download site: market/emoji/<key>.<first 16 of sha256>.webp.
// node scripts/sync-emoji.mjs [--dry-run]
//
// The pictures come from the public client repository at the commit pinned in emoji.json; no copy lives here. Append
// only, like the rest of market/: every target is looked at before anything is written, one with other bytes stops
// the whole run, and the only write goes through putObject.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { fail, sha256 } from './lib.mjs';
import { MARKET_PREFIX, ossClient, putObject } from './sync.mjs';

const EMOJI_PREFIX = `${MARKET_PREFIX}emoji/`;
export const CACHE_CONTROL = 'public, max-age=31536000, immutable';
export const pins = JSON.parse(readFileSync(new URL('./emoji.json', import.meta.url), 'utf8'));
const DIR = 'packages/session-chat-ui/src/emoji/fluent-assets';

export function sourceUrl(name, commit = pins.commit) {
  return `https://raw.githubusercontent.com/GUYI-AI/gugu/${commit}/${DIR}/${name.split('.')[0]}.animated.webp`;
}
export const publicUrl = (name) => `https://download.gugu.nextmind.space/${EMOJI_PREFIX}${name}`;

/** 'new' or 'same'; an object with other bytes is refused. */
async function stateOf(client, name, bytes) {
  let head;
  try {
    head = await client.head(EMOJI_PREFIX + name);
  } catch (error) {
    if (error.code !== 'NoSuchKey' && error.status !== 404) throw error;
    return 'new';
  }
  const etag = String(head.res.headers.etag ?? '').replace(/"/g, '').toLowerCase();
  if (etag !== createHash('md5').update(bytes).digest('hex')) fail(`${EMOJI_PREFIX}${name} exists with other bytes; nothing was written`);
  return 'same';
}

export async function syncEmoji({ client, dryRun, files = pins.files, request = fetch, log = console.log }) {
  const ready = [];
  for (const [name, expected] of Object.entries(files)) {
    if (!/^[0-9a-f-]+\.[0-9a-f]{16}\.webp$/.test(name) || !expected.startsWith(name.split('.')[1])) fail(`Invalid emoji name: ${name}`);
    const response = await request(sourceUrl(name));
    if (!response.ok) fail(`Cannot read ${sourceUrl(name)}: HTTP ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (sha256(bytes) !== expected) fail(`${name}: the client repository's file does not match its pin`);
    ready.push({ name, bytes, state: await stateOf(client, name, bytes) });
  }
  for (const { name, bytes, state } of ready) log(`${state}\t${bytes.length}\t${EMOJI_PREFIX}${name}`);
  const fresh = ready.filter((file) => file.state === 'new');
  log(`${ready.length} files, ${ready.reduce((sum, file) => sum + file.bytes.length, 0)} bytes: ${fresh.length} to write, ${ready.length - fresh.length} already there${dryRun ? ' (dry run, nothing written)' : ''}`);
  if (dryRun) return ready;
  for (const { name, bytes } of fresh) await putObject(client, EMOJI_PREFIX + name, bytes, 'image/webp', false, CACHE_CONTROL);
  for (const { name, bytes } of ready) {
    const response = await request(publicUrl(name));
    const served = response.ok ? Buffer.from(await response.arrayBuffer()) : null;
    if (!served || !served.equals(bytes) || response.headers.get('content-type') !== 'image/webp' || response.headers.get('cache-control') !== CACHE_CONTROL) {
      fail(`${publicUrl(name)} is not served as written: HTTP ${response.status}, ${response.headers.get('content-type')}, ${response.headers.get('cache-control')}`);
    }
  }
  log(`read back ${ready.length} files from the public address`);
  return ready;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values } = parseArgs({ options: { 'dry-run': { type: 'boolean', default: false } } });
  await syncEmoji({ client: ossClient(), dryRun: values['dry-run'] });
}

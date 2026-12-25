import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { sha256 } from './lib.mjs';
import { CACHE_CONTROL, pins, publicUrl, sourceUrl, syncEmoji } from './sync-emoji.mjs';

const pictures = [Buffer.from('cake'), Buffer.from('party')];
const names = ['1f382', '1f389'].map((key, i) => `${key}.${sha256(pictures[i]).slice(0, 16)}.webp`);
const files = Object.fromEntries(names.map((name, i) => [name, sha256(pictures[i])]));

function site(existing = {}) {
  const objects = new Map(Object.entries(existing));
  const puts = [];
  const client = {
    async head(key) {
      if (!objects.has(key)) throw Object.assign(new Error('missing'), { status: 404 });
      return { res: { headers: { etag: `"${createHash('md5').update(objects.get(key)).digest('hex').toUpperCase()}"` } } };
    },
    async put(key, bytes, { headers }) {
      puts.push({ key, headers });
      objects.set(key, bytes);
    },
  };
  const request = async (url) => {
    const source = names.findIndex((name) => sourceUrl(name) === url);
    const name = names.find((candidate) => publicUrl(candidate) === url);
    return new Response(source >= 0 ? pictures[source] : objects.get(`market/emoji/${name}`), { headers: { 'content-type': 'image/webp', 'cache-control': CACHE_CONTROL } });
  };
  return { client, request, puts };
}

test('every pinned emoji is named by its own content', () => {
  assert.match(pins.commit, /^[0-9a-f]{40}$/);
  for (const [name, hash] of Object.entries(pins.files)) assert.equal(name.split('.')[1], hash.slice(0, 16));
});

test('a dry run writes nothing', async () => {
  const { client, request, puts } = site();
  const ready = await syncEmoji({ client, request, files, dryRun: true, log: () => {} });
  assert.deepEqual(ready.map((file) => file.state), ['new', 'new']);
  assert.equal(puts.length, 0);
});

test('only missing files are written, with immutable headers and no overwrite', async () => {
  const { client, request, puts } = site({ [`market/emoji/${names[0]}`]: pictures[0] });
  await syncEmoji({ client, request, files, dryRun: false, log: () => {} });
  assert.deepEqual(puts, [{
    key: `market/emoji/${names[1]}`,
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': CACHE_CONTROL, 'x-oss-forbid-overwrite': 'true' },
  }]);
});

test('one target with other bytes stops the run before any write', async () => {
  const { client, request, puts } = site({ [`market/emoji/${names[1]}`]: Buffer.from('other') });
  await assert.rejects(syncEmoji({ client, request, files, dryRun: false, log: () => {} }), /nothing was written/);
  assert.equal(puts.length, 0);
});

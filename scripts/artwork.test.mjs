import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { readArtwork } from './artwork.mjs';
import { sha256 } from './lib.mjs';
import { INDEX_KEY, readBack, sync } from './sync.mjs';

const key = name => 'media/probe/' + sha256(name) + '.jpg';
const title = { src: key('chart'), zh: '对比月营收', en: 'Compare monthly revenue' };
const poster = { src: key('poster'), hide: true };
const framed = { src: key('already titled') };

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'gallery-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, 'apps');
  mkdirSync(dir);
  mkdirSync(join(root, 'artwork'));
  const file = join(root, 'artwork', 'gallery.json');
  const write = data => writeFileSync(file, JSON.stringify(data));
  return { dir, file, write };
}

test('gallery validation rejects malformed, ambiguous and cross-app entries', t => {
  const { dir, file, write } = fixture(t);
  const read = () => readArtwork(dir, [{ id: 'probe' }]);
  for (const data of [
    null, [], { unknown: [title] }, { probe: {} }, { probe: [] }, { probe: [null] },
    { probe: Array.from({ length: 9 }, (_, i) => ({ src: key(String(i)) })) },
    { probe: [poster] }, { probe: [title, { src: title.src, hide: true }] },
    ...[
      { src: key('x').replace('probe', 'other') }, { src: key('x') + '?download' },
      { src: 'media/probe/a.png' }, { src: key('x').replace('.jpg', '.svg') },
      { src: key('x'), hide: false }, { ...title, hide: true }, { ...title, extra: 1 },
      { src: key('x'), zh: '没有英文' }, { ...title, zh: '  ' }, { ...title, en: 5 },
      { ...title, zh: '两\n行' }, { ...title, en: '\u200b' }, { ...title, en: 'x'.repeat(81) },
    ].map(row => ({ probe: [row] })),
  ]) {
    write(data);
    assert.throws(read, /gallery|Gallery/, JSON.stringify(data));
  }
  writeFileSync(file, ' '.repeat(65536) + '{}');
  assert.throws(read, /Invalid gallery file/);
  rmSync(file);
  symlinkSync('missing', file);
  assert.throws(read, /Invalid gallery file/);
});

test('gallery sync uses published screenshot keys, leaves metadata alone and checks readback', async t => {
  const { dir, file, write } = fixture(t);
  const version = { version: '1.0.0', repo: 'owner/probe', path: '.', commit: '0'.repeat(40), sha256: '1'.repeat(64), bytes: 1, yanked: null };
  const appFile = join(dir, 'probe.json');
  const old = { ...version, version: '0.9.0' };
  writeFileSync(appFile, JSON.stringify({ id: 'probe', unlisted: false, deprecated: null, versions: [old, version] }));
  const meta = { screenshots: [poster.src, framed.src, title.src, key('new')], icon: key('icon') };
  const legacy = {};
  const puts = [];
  const client = {
    async get(name) {
      if (name === 'market/meta/probe/0.9.0.json') return { content: Buffer.from(JSON.stringify(legacy)) };
      assert.equal(name, 'market/meta/probe/1.0.0.json');
      return { content: Buffer.from(JSON.stringify(meta)) };
    },
    async put(name, bytes) {
      assert.equal(name, INDEX_KEY);
      puts.push(JSON.parse(bytes));
    },
  };
  const publish = () => sync({ dir, client, log: () => {} });
  const gallery = [title, framed, poster];
  write({ probe: gallery });
  await publish();
  const [index] = puts;
  const [app] = index.apps;
  assert.deepEqual(app.gallery, gallery);
  assert.equal(app.cover, undefined);
  assert.equal(app.versions[0].gallery, undefined);
  const check = served => readBack({ index, fetch: async () => Response.json(served), log: () => {} });
  await check(index);
  for (const stale of [
    undefined, gallery.toReversed(), [title, framed], [{ ...title, en: 'Other' }, framed, poster],
    [{ ...title, zh: '已更新' }, framed, poster], [title, framed, { src: poster.src }],
  ]) {
    await assert.rejects(check({ apps: [{ ...app, gallery: stale }] }), /Stale catalog artwork/);
  }
  legacy.screenshots = [poster.src];
  await assert.rejects(publish(), /Gallery hides every screenshot: probe@0.9.0/);
  legacy.screenshots.push(key('old'));
  write({ probe: [{ src: meta.icon }] });
  await assert.rejects(publish(), /Unknown gallery screenshot/);
  assert.equal(puts.length, 1);
  rmSync(file);
  await publish();
  assert.equal('gallery' in puts[1].apps[0], false);
  assert.deepEqual(puts[1].apps[0].versions, app.versions);
});

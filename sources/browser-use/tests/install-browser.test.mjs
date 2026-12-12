import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { crc32 } from 'node:zlib';
import { registry } from 'playwright-core/lib/coreBundle';
import { chromeDownload, installChrome, removeChrome } from '../program-src/install-browser.mjs';
import pinned from '../program-src/chrome-archives.json' with { type: 'json' };

/** A stored (uncompressed) zip of `{ name: text }`, enough for Playwright's extractor. */
function zip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, text] of Object.entries(entries)) {
    const data = Buffer.from(text);
    const file = Buffer.from(name);
    const fields = (header, size) => { const b = Buffer.alloc(size); b.writeUInt32LE(header, 0); return b; };
    const local = fields(0x04034b50, 30);
    local.writeUInt16LE(20, 4); local.writeUInt32LE(crc32(data), 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(file.length, 26);
    const central = fields(0x02014b50, 46);
    central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt32LE(crc32(data), 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(file.length, 28); central.writeUInt32LE(offset, 42);
    locals.push(local, file, data);
    centrals.push(central, file);
    offset += local.length + file.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

const archive = zip({ 'chrome-test/chrome': '#!/bin/sh\necho Chrome\n', 'chrome-test/resources.pak': 'x'.repeat(4096) });
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** Serves `routes` (path → bytes); every request is recorded with the proxy's view of its URL. */
async function serve(routes) {
  const requests = [];
  const server = createServer((request, response) => {
    requests.push(request.url);
    const body = routes[new URL(request.url, 'http://x').pathname];
    if (!body) return response.writeHead(404).end('missing');
    response.writeHead(200, { 'content-length': body.length }).end(body);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  return { origin, requests, close: () => new Promise((resolve) => server.close(resolve)) };
}

function download(urls, overrides = {}) {
  return { browserVersion: '1.0', revision: '7', folder: 'chromium-7', executable: path.join('chrome-test', 'chrome'), urls, sha256: sha256(archive), bytes: archive.length, ...overrides };
}

async function folder() { return mkdtemp(path.join(tmpdir(), 'browser-use-install-')); }

test('installs from the first address that serves the pinned archive, staging nothing behind', async () => {
  const server = await serve({ '/good.zip': archive });
  const dir = await folder();
  const lines = [];
  try {
    const done = await installChrome({ dir, download: download([`${server.origin}/missing.zip`, `${server.origin}/good.zip`]), emit: (line) => lines.push(line) });
    assert.deepEqual({ ...done, diskBytes: undefined }, {
      event: 'done', directory: path.join(dir, 'chromium-7'), executablePath: path.join(dir, 'chromium-7', 'chrome-test', 'chrome'),
      browserVersion: '1.0', revision: '7', sha256: sha256(archive), diskBytes: undefined, alreadyInstalled: false,
    });
    assert.ok(done.diskBytes >= 4096);
    assert.deepEqual(await readdir(dir), ['chromium-7']);
    assert.deepEqual((await readdir(done.directory)).sort(), ['INSTALLATION_COMPLETE', 'chrome-test']);
    if (process.platform !== 'win32') assert.equal((await stat(done.executablePath)).mode & 0o111, 0o111);
    assert.deepEqual(lines.filter((line) => line.event === 'retry').map((line) => line.code), ['download-failed', 'download-failed']);
    const phases = lines.filter((line) => line.event === 'progress').map((line) => line.phase);
    assert.deepEqual([...new Set(phases)], ['download', 'extract', 'verify']);
    assert.deepEqual(lines.findLast((line) => line.phase === 'download'), { event: 'progress', phase: 'download', url: `${server.origin}/good.zip`, receivedBytes: archive.length, totalBytes: archive.length });
  } finally {
    await server.close();
    await rm(dir, { recursive: true, force: true });
  }
});

for (const [name, served, overrides] of [
  ['one changed byte', Buffer.concat([archive.subarray(0, 40), Buffer.from([archive[40] ^ 1]), archive.subarray(41)]), {}],
  ['a wrong size', archive, { bytes: archive.length + 1 }],
]) {
  test(`an archive with ${name} is refused: staging and archive are removed, no Chrome folder appears`, async () => {
    const server = await serve({ '/a.zip': served, '/b.zip': served });
    const dir = await folder();
    const lines = [];
    try {
      await assert.rejects(installChrome({ dir, download: download([`${server.origin}/a.zip`, `${server.origin}/b.zip`], overrides), emit: (line) => lines.push(line) }),
        (error) => error.code === 'hash-mismatch' && error.message.includes('/b.zip'));
      assert.deepEqual(await readdir(dir), []);
      // A wrong archive is not fetched again from the same address; the next address is tried once.
      assert.deepEqual(server.requests, ['/a.zip', '/b.zip']);
      assert.deepEqual(lines.filter((line) => line.event === 'retry').map((line) => line.code), ['hash-mismatch', 'hash-mismatch']);
    } finally {
      await server.close();
      await rm(dir, { recursive: true, force: true });
    }
  });
}

test('the staging of an interrupted run is removed; an incomplete Chrome folder is replaced', async () => {
  const server = await serve({ '/good.zip': archive });
  const dir = await folder();
  try {
    await mkdir(path.join(dir, '.staging-1-dead/chrome-test'), { recursive: true });
    await writeFile(path.join(dir, '.staging-1-dead.zip'), 'partial');
    await mkdir(path.join(dir, 'chromium-7'));
    await writeFile(path.join(dir, 'chromium-7', 'old'), 'old');
    await installChrome({ dir, download: download([`${server.origin}/good.zip`]), emit: () => {} });
    assert.deepEqual(await readdir(dir), ['chromium-7']);
    assert.deepEqual((await readdir(path.join(dir, 'chromium-7'))).sort(), ['INSTALLATION_COMPLETE', 'chrome-test']);
  } finally {
    await server.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('a completed install is kept, not downloaded again; a second installer in the folder is refused', async () => {
  const server = await serve({ '/good.zip': archive });
  const dir = await folder();
  try {
    const url = `${server.origin}/good.zip`;
    const first = await installChrome({ dir, download: download([url]), emit: () => {} });
    const again = await installChrome({ dir, download: download([url]), emit: () => {} });
    assert.deepEqual(again, { ...first, alreadyInstalled: true });
    assert.deepEqual(server.requests, ['/good.zip']);
    // The test runner's parent stands in for another installer that is still running.
    await writeFile(path.join(dir, '.lock'), String(process.ppid));
    await assert.rejects(installChrome({ dir, download: download([url]), emit: () => {} }), (error) => error.code === 'busy');
    await assert.rejects(removeChrome({ dir }), (error) => error.code === 'busy');
    // A lock left by an installer that was ended is taken over.
    await writeFile(path.join(dir, '.lock'), '999999999');
    assert.equal((await removeChrome({ dir })).removed.length, 1);
    assert.deepEqual(await readdir(dir), []);
  } finally {
    await server.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('downloads go through the proxy the environment names', async () => {
  const server = await serve({ '/good.zip': archive });
  const proxy = await serve({});
  const dir = await folder();
  const saved = process.env.HTTP_PROXY;
  try {
    // A forward proxy receives the absolute URL; this one forwards nothing, so the install fails through it.
    process.env.HTTP_PROXY = proxy.origin;
    await assert.rejects(installChrome({ dir, download: download([`${server.origin}/good.zip`]), emit: () => {} }), (error) => error.code === 'download-failed');
    assert.deepEqual(proxy.requests, [`${server.origin}/good.zip`, `${server.origin}/good.zip`]);
    assert.deepEqual(server.requests, []);
  } finally {
    if (saved === undefined) delete process.env.HTTP_PROXY; else process.env.HTTP_PROXY = saved;
    await server.close();
    await proxy.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('remove deletes every installed Chrome and leftover staging, nothing else', async () => {
  const dir = await folder();
  try {
    for (const name of ['chromium-7', 'chromium-1247', '.staging-2-abc', 'keep']) await mkdir(path.join(dir, name));
    const done = await removeChrome({ dir });
    assert.deepEqual(done.removed.sort(), ['.staging-2-abc', 'chromium-1247', 'chromium-7'].map((name) => path.join(dir, name)));
    assert.deepEqual(await readdir(dir), ['keep']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

function fakeRegistry({ url, browserVersion = pinned.browserVersion, revision = pinned.revision, executable = '/cache/chromium-1247/chrome-win64/chrome.exe' }) {
  return { findExecutable: () => ({ downloadURLs: url ? [url] : [], browserVersion, revision, directory: '/cache/chromium-1247', executablePath: () => executable }) };
}

test('what to download comes from Playwright\'s registry: mirror first, then Playwright\'s address, with the pinned hash', () => {
  const remote = `builds/cft/${pinned.browserVersion}/win64/chrome-win64.zip`;
  assert.deepEqual(chromeDownload(fakeRegistry({ url: `https://cdn.playwright.dev/${remote}` })), {
    browserVersion: pinned.browserVersion, revision: pinned.revision, folder: 'chromium-1247', executable: path.join('chrome-win64', 'chrome.exe'),
    urls: [`https://cdn.npmmirror.com/binaries/playwright/${remote}`, `https://cdn.playwright.dev/${remote}`],
    ...pinned.archives['win64/chrome-win64.zip'],
  });
  assert.throws(() => chromeDownload(fakeRegistry({})), (error) => error.code === 'unsupported-platform');
  assert.throws(() => chromeDownload(fakeRegistry({ url: `https://cdn.playwright.dev/builds/cft/${pinned.browserVersion}/linux64/chrome-linux64.zip` })), (error) => error.code === 'unsupported-platform');
  assert.throws(() => chromeDownload(fakeRegistry({ url: `https://cdn.playwright.dev/${remote}`, revision: '1' })), (error) => error.code === 'version-mismatch');
});

test('the pins are for the Chrome the bundled Playwright installs', () => {
  const chromium = registry.registry.findExecutable('chromium');
  assert.deepEqual([chromium.browserVersion, chromium.revision], [pinned.browserVersion, pinned.revision]);
  assert.deepEqual(Object.keys(pinned.archives).sort(), ['mac-arm64/chrome-mac-arm64.zip', 'mac-x64/chrome-mac-x64.zip', 'win64/chrome-win64.zip']);
});

test('the shipped installer answers info without downloading and refuses a bad command line', async () => {
  const program = fileURLToPath(new URL('../app/program/lib/install-browser.mjs', import.meta.url));
  const { stdout } = await promisify(execFile)(process.execPath, [program, 'info']);
  const info = JSON.parse(stdout);
  if (['win32', 'darwin'].includes(process.platform)) assert.equal(info.supported, true, stdout);
  else assert.deepEqual(Object.keys(info), ['event', 'supported', 'reason']);
  const refused = await promisify(execFile)(process.execPath, [program, 'install', '--dir', 'relative']).catch((error) => error);
  assert.equal(refused.code, 1);
  assert.equal(JSON.parse(refused.stdout).code, 'usage');
});

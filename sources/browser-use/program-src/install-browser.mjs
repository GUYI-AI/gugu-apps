import { execFile, fork } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, rmSync } from 'node:fs';
import { access, lstat, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { getUserAgent, registry as playwrightRegistry } from 'playwright-core/lib/coreBundle';
import pinned from './chrome-archives.json' with { type: 'json' };

/**
 * Installs the Chrome for Testing build of the bundled playwright-core for Gugu's standalone browser engine.
 * The host runs this program, never the agent: `install-browser.mjs <info|install|remove> [--dir <absolute>]`.
 * stdout carries one JSON object per line (`event`: info / progress / retry / done / error); logs go to stderr.
 *
 * Playwright's own download child (`registry.runOopDownloadBrowserMain`) downloads and extracts, but into a
 * staging folder and from an archive path this program owns: the archive's sha256 and size are checked against
 * `chrome-archives.json` (taken from the official download) before the folder becomes `chromium-<revision>`.
 * Playwright's own `install` deletes the archive right after extracting, so it could not be checked. The child
 * extracts before the check (its extractor keeps every entry inside the staging folder); nothing there runs before it.
 *
 * `install` keeps a Chrome that is already installed (`alreadyInstalled: true`, no download); to repair one, `remove`
 * first. One `install` or `remove` at a time per folder: a second one is refused with `busy` (`.lock` holds the pid).
 * The host must stop every Chrome it started from the folder, and wait for its process tree to exit, before `remove`.
 */

const MIRROR = 'https://cdn.npmmirror.com/binaries/playwright';
const PLAYWRIGHT_CDN = 'https://cdn.playwright.dev';
const ATTEMPTS_PER_URL = 2;
const STAGING = '.staging-';
const LOCK = '.lock';
const self = fileURLToPath(import.meta.url);

export class InstallError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/** What to download on this machine, from Playwright's registry and the pinned archive table. */
export function chromeDownload(registry = playwrightRegistry.registry, table = pinned) {
  const chromium = registry.findExecutable('chromium');
  const [url] = chromium.downloadURLs;
  const at = url?.indexOf('builds/cft/') ?? -1;
  if (at < 0 || !chromium.executablePath()) throw new InstallError('unsupported-platform', `Chrome for Testing has no build for ${process.platform}-${process.arch} on this system version.`);
  if (chromium.browserVersion !== table.browserVersion || chromium.revision !== table.revision) {
    throw new InstallError('version-mismatch', `Pinned archives are for Chrome ${table.browserVersion} (${table.revision}), Playwright installs ${chromium.browserVersion} (${chromium.revision}).`);
  }
  const remote = url.slice(at);
  const archive = remote.slice(`builds/cft/${chromium.browserVersion}/`.length);
  const expected = table.archives[archive];
  if (!expected) throw new InstallError('unsupported-platform', `No pinned archive for ${archive}.`);
  return {
    browserVersion: chromium.browserVersion,
    revision: chromium.revision,
    folder: path.basename(chromium.directory),
    executable: path.relative(chromium.directory, chromium.executablePath()),
    urls: [`${MIRROR}/${remote}`, `${PLAYWRIGHT_CDN}/${remote}`],
    ...expected,
  };
}

async function sha256(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

async function exists(file) { return access(file).then(() => true, () => false); }

async function diskBytes(directory) {
  let total = 0;
  for (const entry of await readdir(directory, { withFileTypes: true, recursive: true })) {
    if (entry.isFile()) total += (await lstat(path.join(entry.parentPath, entry.name))).size;
  }
  return total;
}

// Windows: antivirus scanning freshly extracted files holds them open for a while.
const remove = (target) => rm(target, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
async function renameRetrying(from, to) {
  for (let attempt = 0; ; attempt++) {
    try { return await rename(from, to); } catch (error) {
      if (attempt >= 9 || !['EPERM', 'EBUSY', 'EACCES'].includes(error.code)) throw error;
      await sleep(Math.min(100 * 2 ** attempt, 2000));
    }
  }
}

/** One attempt: Playwright's download child fetches `url` to `zipPath` and extracts it into `staging`. */
function downloadOnce({ url, zipPath, staging, executablePath, emit, children }) {
  return new Promise((resolve) => {
    const child = fork(self, ['--download-child'], { stdio: ['ignore', 2, 2, 'ipc'] });
    children.add(child);
    let percent = -1;
    child.on('message', (message) => {
      if (message?.method === 'progress') {
        const { done, total } = message.params;
        const now = total ? Math.floor((done / total) * 100) : -1;
        if (now !== percent) { percent = now; emit({ event: 'progress', phase: 'download', url, receivedBytes: done, totalBytes: total }); }
      } else if (message?.method === 'log') {
        if (message.params.message === 'extracting archive') emit({ event: 'progress', phase: 'extract' });
        process.stderr.write(`${message.params.message}\n`);
      }
    });
    child.on('error', (error) => resolve(error));
    child.on('exit', async (code) => {
      children.delete(child);
      if (code !== 0) return resolve(new Error(`download child exited with ${code}`));
      resolve(await exists(path.join(staging, 'INSTALLATION_COMPLETE')) ? null : new Error('download child left no completion marker'));
    });
    child.send({ method: 'download', params: { title: 'Chrome for Testing', browserDirectory: staging, url, zipPath, executablePath, socketTimeout: 30_000, userAgent: getUserAgent() } });
  });
}

/** One install or remove per folder; a lock whose process is gone (ended by the host) is taken over. */
async function lockFolder(dir) {
  const lock = path.join(dir, LOCK);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await writeFile(lock, String(process.pid), { flag: 'wx' });
      return () => rmSync(lock, { force: true });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const owner = Number(await readFile(lock, 'utf8').catch(() => ''));
      if (owner && owner !== process.pid && alive(owner)) throw new InstallError('busy', `Another installer (pid ${owner}) is working in ${dir}.`);
      await rm(lock, { force: true });
    }
  }
  throw new InstallError('busy', `Could not lock ${dir}.`);
}

function alive(pid) {
  try { process.kill(pid, 0); return true; } catch (error) { return error.code === 'EPERM'; }
}

/** Leftovers of an interrupted run in the host's folder. */
async function removeStaging(dir) {
  for (const name of await readdir(dir).catch(() => [])) if (name.startsWith(STAGING)) await remove(path.join(dir, name));
}

export async function installChrome({ dir, download = chromeDownload(), emit, children = new Set() }) {
  await mkdir(dir, { recursive: true });
  const unlock = await lockFolder(dir);
  try { return await installLocked({ dir, download, emit, children }); } finally { unlock(); }
}

async function installLocked({ dir, download, emit, children }) {
  await removeStaging(dir);
  const target = path.join(dir, download.folder);
  const done = async (sha256, alreadyInstalled) => ({
    event: 'done', directory: target, executablePath: path.join(target, download.executable),
    browserVersion: download.browserVersion, revision: download.revision, sha256, diskBytes: await diskBytes(target), alreadyInstalled,
  });
  // A tab may be using it: replacing it would pull files from under a running Chrome.
  if (await exists(path.join(target, 'INSTALLATION_COMPLETE'))) return done(download.sha256, true);
  const staging = path.join(dir, `${STAGING}${process.pid}-${randomUUID().slice(0, 8)}`);
  const zipPath = `${staging}.zip`;
  let failure;
  for (const url of download.urls) {
    for (let attempt = 1; attempt <= ATTEMPTS_PER_URL; attempt++) {
      const error = await downloadOnce({ url, zipPath, staging, executablePath: path.join(staging, download.executable), emit, children });
      if (!error) {
        try {
          emit({ event: 'progress', phase: 'verify' });
          const [actual, { size }] = await Promise.all([sha256(zipPath), lstat(zipPath)]);
          if (actual === download.sha256 && size === download.bytes) {
            await grantAppContainerRead(staging);
            await remove(target); // an incomplete folder, never a completed one (returned above)
            await renameRetrying(staging, target);
            return await done(actual, false);
          }
          failure = new InstallError('hash-mismatch', `The archive from ${url} is ${size} bytes with sha256 ${actual}; expected ${download.bytes} bytes with sha256 ${download.sha256}.`);
        } finally {
          await remove(staging);
          await remove(zipPath);
        }
      } else {
        failure = new InstallError('download-failed', `${url}: ${error.message}`);
        await remove(staging);
        await remove(zipPath);
      }
      emit({ event: 'retry', url, code: failure.code, message: failure.message });
      if (failure.code === 'hash-mismatch') break;
    }
  }
  throw failure;
}

/**
 * Windows: Chrome's sandboxed processes run as an AppContainer and must read the executable; without
 * ALL APPLICATION PACKAGES (S-1-15-2-1) Chrome logs "Sandbox cannot access executable" and restarts its network
 * service. An improvement, not a precondition: a failure is logged and the install goes on.
 */
async function grantAppContainerRead(folder) {
  if (process.platform !== 'win32') return;
  await promisify(execFile)('icacls', [folder, '/grant', '*S-1-15-2-1:(OI)(CI)(RX)', '/T', '/Q'])
    .catch((error) => process.stderr.write(`icacls failed, Chrome's sandbox may not read its files: ${error.message}\n`));
}

/** Every Chrome this program installed into `dir`, of any revision, and leftovers. */
export async function removeChrome({ dir }) {
  if (!await exists(dir)) return { event: 'done', removed: [] };
  const unlock = await lockFolder(dir);
  try { return await removeLocked({ dir }); } finally { unlock(); }
}

async function removeLocked({ dir }) {
  const removed = [];
  for (const name of await readdir(dir).catch(() => [])) {
    if (!/^chromium-\d+$/.test(name) && !name.startsWith(STAGING)) continue;
    await remove(path.join(dir, name));
    removed.push(path.join(dir, name));
  }
  return { event: 'done', removed };
}

export async function runInstaller(argv, emit, children = new Set()) {
  const [command, flag, dir] = argv;
  if (command === 'info' && argv.length === 1) {
    // Answers without downloading: the host shows the engine only where it can be installed, with the real size.
    try {
      const download = chromeDownload();
      return { event: 'info', supported: true, browserVersion: download.browserVersion, revision: download.revision, archiveBytes: download.bytes, sha256: download.sha256 };
    } catch (error) {
      if (error.code !== 'unsupported-platform') throw error;
      return { event: 'info', supported: false, reason: error.message };
    }
  }
  if (!['install', 'remove'].includes(command) || flag !== '--dir' || !path.isAbsolute(dir ?? '') || argv.length !== 3) {
    throw new InstallError('usage', 'Usage: install-browser.mjs info | install --dir <absolute> | remove --dir <absolute>');
  }
  return command === 'install' ? installChrome({ dir, emit, children }) : removeChrome({ dir });
}

if (process.argv[1] === self) {
  if (process.argv[2] === '--download-child') {
    playwrightRegistry.runOopDownloadBrowserMain();
  } else {
    const emit = (line) => process.stdout.write(JSON.stringify(line) + '\n');
    const children = new Set();
    // The host cancels with a signal (POSIX) or by ending the process tree (Windows); staging is removed next run.
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
      for (const child of children) child.kill();
      emit({ event: 'error', code: 'cancelled', message: `Stopped by ${signal}.` });
      process.exit(1);
    });
    runInstaller(process.argv.slice(2), emit, children).then(emit, (error) => {
      emit({ event: 'error', code: error.code ?? 'failed', message: error.message });
      process.exitCode = 1;
    });
  }
}

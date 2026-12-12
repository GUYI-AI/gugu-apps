import { createRequire as __buRequire } from "node:module"; import { fileURLToPath as __buPath } from "node:url"; import { dirname as __buDir } from "node:path"; const require = __buRequire(import.meta.url); const __filename = __buPath(import.meta.url); const __dirname = __buDir(__filename);
import {
  __toESM,
  require_coreBundle
} from "./chunk-RQM6PF2K.mjs";

// program-src/install-browser.mjs
var import_coreBundle = __toESM(require_coreBundle(), 1);
import { execFile } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { constants, createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { access, chmod, link, lstat, mkdir, readFile, readdir, rename, rm, rmdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

// program-src/chrome-archives.json
var chrome_archives_default = {
  comment: "Chrome for Testing archives Gugu's standalone browser installs, pinned by the sha256 and size of the official download (storage.googleapis.com/chrome-for-testing-public/<version>/<path>). browserVersion and revision must equal the chromium entry of playwright-core's browsers.json (build.mjs checks); update them together.",
  browserVersion: "155.0.8059.12",
  revision: "1247",
  archives: {
    "win64/chrome-win64.zip": { sha256: "48e66b6d93271398c68564ac8ca081b862cb7b78851ec3eae376a9a8d1941a15", bytes: 207283631 },
    "mac-arm64/chrome-mac-arm64.zip": { sha256: "d64771a096fffd48b49a65e481dda50ae43a7de55fb93acfa6aece26ec3b10db", bytes: 192946713 },
    "mac-x64/chrome-mac-x64.zip": { sha256: "580b3ea6231df5cb9760e27a889dfde21f391adbd58429d72be4684f789e8682", bytes: 203267451 }
  }
};

// program-src/install-browser.mjs
var MIRROR = "https://cdn.npmmirror.com/binaries/playwright";
var PLAYWRIGHT_CDN = "https://cdn.playwright.dev";
var ATTEMPTS_PER_URL = 2;
var STAGING = ".staging-";
var LOCK = ".lock";
var self = fileURLToPath(import.meta.url);
var InstallError = class extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
};
function chromeDownload(registry = import_coreBundle.registry.registry, table = chrome_archives_default, machine = process) {
  if (machine.platform === "win32" && machine.arch !== "x64") {
    throw new InstallError("unsupported-platform", "Chrome for Testing requires x64 Windows.");
  }
  const chromium = registry.findExecutable("chromium");
  const [url] = chromium.downloadURLs;
  const at = url?.indexOf("builds/cft/") ?? -1;
  if (at < 0 || !chromium.executablePath()) throw new InstallError("unsupported-platform", `Chrome for Testing has no build for ${process.platform}-${process.arch} on this system version.`);
  if (chromium.browserVersion !== table.browserVersion || chromium.revision !== table.revision) {
    throw new InstallError("version-mismatch", `Pinned archives are for Chrome ${table.browserVersion} (${table.revision}), Playwright installs ${chromium.browserVersion} (${chromium.revision}).`);
  }
  const remote = url.slice(at);
  const archive = remote.slice(`builds/cft/${chromium.browserVersion}/`.length);
  const expected = table.archives[archive];
  if (!expected) throw new InstallError("unsupported-platform", `No pinned archive for ${archive}.`);
  return {
    browserVersion: chromium.browserVersion,
    revision: chromium.revision,
    folder: path.basename(chromium.directory),
    executable: path.relative(chromium.directory, chromium.executablePath()),
    urls: [`${MIRROR}/${remote}`, `${PLAYWRIGHT_CDN}/${remote}`],
    ...expected
  };
}
async function exists(file) {
  try {
    await access(file);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}
async function diskBytes(directory) {
  let total = 0;
  for (const entry of await readdir(directory, { withFileTypes: true, recursive: true })) {
    if (entry.isFile()) total += (await lstat(path.join(entry.parentPath, entry.name))).size;
  }
  return total;
}
var remove = (target) => rm(target, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
async function renameRetrying(from, to) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await rename(from, to);
    } catch (error) {
      if (attempt >= 9 || !["EPERM", "EBUSY", "EACCES"].includes(error.code)) throw error;
      await sleep(Math.min(100 * 2 ** attempt, 2e3));
    }
  }
}
async function downloadOnce({ url, zipPath, download, emit }) {
  const totalBytes = download.bytes;
  let receivedBytes = 0;
  let percent = 0;
  const progress = () => emit({ event: "progress", phase: "download", url, receivedBytes, totalBytes });
  progress();
  const response = await new Promise((resolve, reject) => {
    import_coreBundle.utils.httpRequest({ url, headers: { "User-Agent": (0, import_coreBundle.getUserAgent)() }, socketTimeout: 3e4 }, resolve, reject);
  });
  if (response.statusCode !== 200) {
    response.destroy();
    throw new Error(`HTTP ${response.statusCode}`);
  }
  const hash = createHash("sha256");
  const mismatch = () => new InstallError("hash-mismatch", `Archive size or sha256 mismatch at ${url}.`);
  const output = createWriteStream(zipPath, { flags: "wx", mode: 384 });
  const closed = new Promise((resolve) => output.once("close", resolve));
  await pipeline(response, async function* (input) {
    for await (const chunk of input) {
      receivedBytes += chunk.length;
      if (receivedBytes > totalBytes) throw mismatch();
      hash.update(chunk);
      const next = Math.floor(receivedBytes * 100 / totalBytes);
      if (next !== percent) {
        percent = next;
        progress();
      }
      yield chunk;
    }
  }, output).finally(() => closed);
  emit({ event: "progress", phase: "verify" });
  const actual = hash.digest("hex");
  if (actual !== download.sha256 || receivedBytes !== totalBytes) throw mismatch();
}
async function lockFolder(dir) {
  const lock = path.join(dir, LOCK);
  const candidate = path.join(dir, ".claim-" + randomUUID());
  const busy = () => new InstallError("busy", "Another browser operation holds the installation folder.");
  const claim = async () => {
    try {
      await link(candidate, lock);
      return true;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      return false;
    }
  };
  await writeFile(candidate, String(process.pid), { flag: "wx", mode: 384 });
  try {
    const own = await lstat(candidate, { bigint: true });
    if (!await claim()) {
      const guard = lock + ".reaping";
      try {
        await mkdir(guard);
      } catch (error) {
        if (error.code === "EEXIST") throw busy();
        throw error;
      }
      try {
        const owner = await readFile(lock, "utf8").catch((error) => {
          if (error.code === "ENOENT") return null;
          throw error;
        });
        if (owner !== null) {
          if (!/^[1-9]\d*$/.test(owner) || !Number.isSafeInteger(Number(owner))) throw busy();
          let dead = false;
          try {
            process.kill(Number(owner), 0);
          } catch (error) {
            dead = error.code === "ESRCH";
          }
          if (!dead) throw busy();
          await unlink(lock);
        }
        if (!await claim()) throw busy();
      } finally {
        await rmdir(guard);
      }
    }
    return async () => {
      const current = await lstat(lock, { bigint: true });
      if (current.ino !== own.ino || current.dev !== own.dev) throw busy();
      await unlink(lock);
    };
  } finally {
    await unlink(candidate);
  }
}
async function removeStaging(dir) {
  for (const name of await readdir(dir)) if (name.startsWith(STAGING)) await remove(path.join(dir, name));
}
async function installChrome({ dir, download = chromeDownload(), emit }) {
  await mkdir(dir, { recursive: true });
  const unlock = await lockFolder(dir);
  try {
    return await installLocked({ dir, download, emit });
  } finally {
    await unlock();
  }
}
async function installLocked({ dir, download, emit }) {
  await removeStaging(dir);
  const target = path.join(dir, download.folder);
  const marker = "INSTALLATION_COMPLETE";
  const receipt = { browserVersion: download.browserVersion, revision: download.revision, sha256: download.sha256 };
  const done = async (alreadyInstalled) => ({
    event: "done",
    directory: target,
    executablePath: path.join(target, download.executable),
    ...receipt,
    diskBytes: await diskBytes(target),
    alreadyInstalled
  });
  const installed = path.join(target, marker);
  if (await exists(installed)) {
    const exe = path.join(target, download.executable);
    const invalid = () => new InstallError("repair-required", "Remove the incomplete or outdated installation before reinstalling.");
    let saved;
    try {
      saved = JSON.parse(await readFile(installed, "utf8"));
    } catch (error) {
      if (error instanceof SyntaxError) throw invalid();
      throw error;
    }
    if (!Object.keys(receipt).every((key) => saved?.[key] === receipt[key]) || !(await lstat(target)).isDirectory() || !(await lstat(installed)).isFile() || !await exists(exe) || !(await lstat(exe)).isFile()) throw invalid();
    await access(exe, constants.X_OK).catch(() => {
      throw invalid();
    });
    return done(true);
  }
  const staging = path.join(dir, `${STAGING}${process.pid}-${randomUUID().slice(0, 8)}`);
  const zipPath = `${staging}.zip`;
  let failure;
  for (const url of download.urls) {
    for (let attempt = 1; attempt <= ATTEMPTS_PER_URL; attempt++) {
      try {
        try {
          await downloadOnce({ url, zipPath, download, emit });
        } catch (error) {
          failure = error instanceof InstallError ? error : new InstallError("download-failed", `${url}: ${error.message}`);
          emit({ event: "retry", url, code: failure.code, message: failure.message });
          if (failure.code === "hash-mismatch") break;
          continue;
        }
        emit({ event: "progress", phase: "extract" });
        await import_coreBundle.utils.extractZip(zipPath, { dir: staging });
        await chmod(path.join(staging, download.executable), 493);
        await writeFile(path.join(staging, marker), JSON.stringify(receipt), { flag: "wx" });
        await grantAppContainerRead(staging);
        await remove(target);
        await renameRetrying(staging, target);
        return await done(false);
      } finally {
        await Promise.all([remove(staging), remove(zipPath)]);
      }
    }
  }
  throw failure;
}
async function grantAppContainerRead(folder) {
  if (process.platform !== "win32") return;
  await promisify(execFile)("icacls", [folder, "/grant", "*S-1-15-2-1:(OI)(CI)(RX)", "/T", "/Q"]).catch((error) => process.stderr.write(`icacls failed, Chrome's sandbox may not read its files: ${error.message}
`));
}
async function removeChrome({ dir }) {
  if (!await exists(dir)) return { event: "done", removed: [] };
  const unlock = await lockFolder(dir);
  try {
    return await removeLocked({ dir });
  } finally {
    await unlock();
  }
}
async function removeLocked({ dir }) {
  const removed = [];
  for (const name of await readdir(dir)) {
    if (!/^chromium-\d+$/.test(name) && !name.startsWith(STAGING)) continue;
    await remove(path.join(dir, name));
    removed.push(path.join(dir, name));
  }
  return { event: "done", removed };
}
async function runInstaller(argv, emit) {
  const [command, flag, dir] = argv;
  if (command === "info" && argv.length === 1) {
    try {
      const download = chromeDownload();
      return { event: "info", supported: true, browserVersion: download.browserVersion, revision: download.revision, archiveBytes: download.bytes, sha256: download.sha256 };
    } catch (error) {
      if (error.code !== "unsupported-platform") throw error;
      return { event: "info", supported: false, reason: error.message };
    }
  }
  if (!["install", "remove"].includes(command) || flag !== "--dir" || !path.isAbsolute(dir ?? "") || argv.length !== 3) {
    throw new InstallError("usage", "Usage: install-browser.mjs info | install --dir <absolute> | remove --dir <absolute>");
  }
  return command === "install" ? installChrome({ dir, emit }) : removeChrome({ dir });
}
if (process.argv[1] === self) {
  const emit = (line) => process.stdout.write(JSON.stringify(line) + "\n");
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {
    emit({ event: "error", code: "cancelled", message: `Stopped by ${signal}.` });
    process.exit(1);
  });
  runInstaller(process.argv.slice(2), emit).then(emit, (error) => {
    emit({ event: "error", code: error.code ?? "failed", message: error.message });
    process.exitCode = 1;
  });
}
export {
  InstallError,
  chromeDownload,
  installChrome,
  removeChrome,
  runInstaller
};

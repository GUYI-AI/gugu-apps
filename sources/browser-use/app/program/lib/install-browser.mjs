import { createRequire as __buRequire } from "node:module"; import { fileURLToPath as __buPath } from "node:url"; import { dirname as __buDir } from "node:path"; const require = __buRequire(import.meta.url); const __filename = __buPath(import.meta.url); const __dirname = __buDir(__filename);
import {
  __toESM,
  require_coreBundle
} from "./chunk-RQM6PF2K.mjs";

// program-src/install-browser.mjs
var import_coreBundle = __toESM(require_coreBundle(), 1);
import { execFile, fork } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream, rmSync } from "node:fs";
import { access, lstat, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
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
function chromeDownload(registry = import_coreBundle.registry.registry, table = chrome_archives_default) {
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
async function sha256(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}
async function exists(file) {
  return access(file).then(() => true, () => false);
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
function downloadOnce({ url, zipPath, staging, executablePath, emit, children }) {
  return new Promise((resolve) => {
    const child = fork(self, ["--download-child"], { stdio: ["ignore", 2, 2, "ipc"] });
    children.add(child);
    let percent = -1;
    child.on("message", (message) => {
      if (message?.method === "progress") {
        const { done, total } = message.params;
        const now = total ? Math.floor(done / total * 100) : -1;
        if (now !== percent) {
          percent = now;
          emit({ event: "progress", phase: "download", url, receivedBytes: done, totalBytes: total });
        }
      } else if (message?.method === "log") {
        if (message.params.message === "extracting archive") emit({ event: "progress", phase: "extract" });
        process.stderr.write(`${message.params.message}
`);
      }
    });
    child.on("error", (error) => resolve(error));
    child.on("exit", async (code) => {
      children.delete(child);
      if (code !== 0) return resolve(new Error(`download child exited with ${code}`));
      resolve(await exists(path.join(staging, "INSTALLATION_COMPLETE")) ? null : new Error("download child left no completion marker"));
    });
    child.send({ method: "download", params: { title: "Chrome for Testing", browserDirectory: staging, url, zipPath, executablePath, socketTimeout: 3e4, userAgent: (0, import_coreBundle.getUserAgent)() } });
  });
}
async function lockFolder(dir) {
  const lock = path.join(dir, LOCK);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await writeFile(lock, String(process.pid), { flag: "wx" });
      return () => rmSync(lock, { force: true });
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const owner = Number(await readFile(lock, "utf8").catch(() => ""));
      if (owner && owner !== process.pid && alive(owner)) throw new InstallError("busy", `Another installer (pid ${owner}) is working in ${dir}.`);
      await rm(lock, { force: true });
    }
  }
  throw new InstallError("busy", `Could not lock ${dir}.`);
}
function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}
async function removeStaging(dir) {
  for (const name of await readdir(dir).catch(() => [])) if (name.startsWith(STAGING)) await remove(path.join(dir, name));
}
async function installChrome({ dir, download = chromeDownload(), emit, children = /* @__PURE__ */ new Set() }) {
  await mkdir(dir, { recursive: true });
  const unlock = await lockFolder(dir);
  try {
    return await installLocked({ dir, download, emit, children });
  } finally {
    unlock();
  }
}
async function installLocked({ dir, download, emit, children }) {
  await removeStaging(dir);
  const target = path.join(dir, download.folder);
  const done = async (sha2562, alreadyInstalled) => ({
    event: "done",
    directory: target,
    executablePath: path.join(target, download.executable),
    browserVersion: download.browserVersion,
    revision: download.revision,
    sha256: sha2562,
    diskBytes: await diskBytes(target),
    alreadyInstalled
  });
  if (await exists(path.join(target, "INSTALLATION_COMPLETE"))) return done(download.sha256, true);
  const staging = path.join(dir, `${STAGING}${process.pid}-${randomUUID().slice(0, 8)}`);
  const zipPath = `${staging}.zip`;
  let failure;
  for (const url of download.urls) {
    for (let attempt = 1; attempt <= ATTEMPTS_PER_URL; attempt++) {
      const error = await downloadOnce({ url, zipPath, staging, executablePath: path.join(staging, download.executable), emit, children });
      if (!error) {
        try {
          emit({ event: "progress", phase: "verify" });
          const [actual, { size }] = await Promise.all([sha256(zipPath), lstat(zipPath)]);
          if (actual === download.sha256 && size === download.bytes) {
            await grantAppContainerRead(staging);
            await remove(target);
            await renameRetrying(staging, target);
            return await done(actual, false);
          }
          failure = new InstallError("hash-mismatch", `The archive from ${url} is ${size} bytes with sha256 ${actual}; expected ${download.bytes} bytes with sha256 ${download.sha256}.`);
        } finally {
          await remove(staging);
          await remove(zipPath);
        }
      } else {
        failure = new InstallError("download-failed", `${url}: ${error.message}`);
        await remove(staging);
        await remove(zipPath);
      }
      emit({ event: "retry", url, code: failure.code, message: failure.message });
      if (failure.code === "hash-mismatch") break;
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
    unlock();
  }
}
async function removeLocked({ dir }) {
  const removed = [];
  for (const name of await readdir(dir).catch(() => [])) {
    if (!/^chromium-\d+$/.test(name) && !name.startsWith(STAGING)) continue;
    await remove(path.join(dir, name));
    removed.push(path.join(dir, name));
  }
  return { event: "done", removed };
}
async function runInstaller(argv, emit, children = /* @__PURE__ */ new Set()) {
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
  return command === "install" ? installChrome({ dir, emit, children }) : removeChrome({ dir });
}
if (process.argv[1] === self) {
  if (process.argv[2] === "--download-child") {
    import_coreBundle.registry.runOopDownloadBrowserMain();
  } else {
    const emit = (line) => process.stdout.write(JSON.stringify(line) + "\n");
    const children = /* @__PURE__ */ new Set();
    for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {
      for (const child of children) child.kill();
      emit({ event: "error", code: "cancelled", message: `Stopped by ${signal}.` });
      process.exit(1);
    });
    runInstaller(process.argv.slice(2), emit, children).then(emit, (error) => {
      emit({ event: "error", code: error.code ?? "failed", message: error.message });
      process.exitCode = 1;
    });
  }
}
export {
  InstallError,
  chromeDownload,
  installChrome,
  removeChrome,
  runInstaller
};

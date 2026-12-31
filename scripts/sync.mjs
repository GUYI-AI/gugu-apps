// 合并后:把索引同步到下载站 market/。node scripts/sync.mjs [--dry-run]
//
// 只追加:除 market/index.json 之外,每个文件只写一次(x-oss-forbid-overwrite)。已经在的、字节相同 → 跳过;
// 字节不同 → 报红,❌ 覆盖。这把钥匙能写整个发布桶(桌面安装包、server 包也在里面),
// 所以「只写 market/ 下面」在 put 这一处硬守,不靠调用方自觉。
//
// 每一版的顺序:包 → 图标 / 截图 → meta。meta 最后写:它在,就说明这一版的文件都齐了,下次直接跳过 —— 已发布的版本
// 从不重判,新规矩(store/ 的产品页内容)只管新登记的版本。
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { readArtwork } from './artwork.mjs';
import OSS from 'ali-oss';
import { bundleKey, fail, metaKey, readApps, rebuildVersion } from './lib.mjs';
import { loadClientContract } from './client-contract.mjs';
import { bundleSkills, expertDocument, expertKey, expertPublishedAt, expertRow, readExperts } from './experts.mjs';

export const MARKET_PREFIX = 'market/';
export const INDEX_KEY = `${MARKET_PREFIX}index.json`;
export const PUBLIC_INDEX_URL = `https://download.gugu.nextmind.space/${INDEX_KEY}`;

function sameObject(key, bytes, head) {
  const etag = String(head.res.headers.etag ?? '').replace(/"/g, '').toLowerCase();
  const md5 = createHash('md5').update(bytes).digest('hex');
  if (etag !== md5) fail(`${key} 已经在下载站上,而且字节不同(ETag ${etag} ≠ ${md5})。已发布的文件不可变,❌ 覆盖`);
  return 'same';
}

/**
 * 写一个对象。唯一的写口。
 * - key 不在 market/ 下 → 拒绝;
 * - 除 index.json 外先 HEAD 比 MD5(OSS 简单上传的 ETag 就是内容 MD5),已存在同字节跳过,不同字节报红。
 * - 不存在才 PUT,仍带 forbid-overwrite 防并发写入;撞上同名时再核 ETag。
 * 回 'written' | 'same'。
 */
export async function putObject(client, key, bytes, contentType, dryRun = false, cacheControl = 'public, max-age=2592000, immutable') {
  if (!key.startsWith(MARKET_PREFIX) || key.includes('..')) fail(`拒绝写 market/ 以外的路径: ${key}`);
  const mutable = key === INDEX_KEY;
  if (dryRun) return 'written';
  if (!mutable) {
    let head;
    try {
      head = await client.head(key);
    } catch (error) {
      if (error.code !== 'NoSuchKey' && error.status !== 404) throw error;
    }
    if (head) return sameObject(key, bytes, head);
  }
  const headers = {
    'Content-Type': contentType,
    'Cache-Control': mutable ? 'public, max-age=60' : cacheControl,
    ...(mutable ? {} : { 'x-oss-forbid-overwrite': 'true' }),
  };
  try {
    await client.put(key, bytes, { headers });
    return 'written';
  } catch (error) {
    if (mutable || error.code !== 'FileAlreadyExists') throw error;
    return sameObject(key, bytes, await client.head(key));
  }
}

async function readJson(client, key) {
  try {
    return JSON.parse((await client.get(key)).content.toString('utf8'));
  } catch (error) {
    if (error.code === 'NoSuchKey' || error.status === 404) return null;
    throw error;
  }
}

export function ossClient() {
  const need = ['ALIYUN_ACCESS_KEY_ID', 'ALIYUN_ACCESS_KEY_SECRET', 'ALIYUN_OSS_BUCKET', 'ALIYUN_OSS_REGION'];
  for (const name of need) if (!process.env[name]) fail(`缺环境变量 ${name}`);
  return new OSS({
    accessKeyId: process.env.ALIYUN_ACCESS_KEY_ID,
    accessKeySecret: process.env.ALIYUN_ACCESS_KEY_SECRET,
    bucket: process.env.ALIYUN_OSS_BUCKET,
    region: process.env.ALIYUN_OSS_REGION,
    secure: true,
  });
}

/**
 * 一版:没有 meta 就重打、核 sha、写文件、最后写 meta;回 meta。meta 带上产品页内容(客户端 marketListing 读它):
 * about(各语言)与截图地址;这一版改了什么是 releaseNotes(defaultLocale 那份,目录里也有一份,版本历史由它拼),
 * 各语言的在 releaseNotesLocalized(只认字符串的老客户端不读它)。
 */
async function syncVersion(client, app, version, dryRun, log, contract, rebuild) {
  const key = MARKET_PREFIX + metaKey(app.id, version);
  const existing = await readJson(client, key);
  if (existing) return existing;
  const { bytes, inspected, release, raw, signature, artifacts } = await rebuild(app, version, await contract());
  const counts = { written: 0, same: 0 };
  const put = async (relativeKey, body, type) => {
    counts[await putObject(client, MARKET_PREFIX + relativeKey, body, type, dryRun)] += 1;
  };
  await put(bundleKey(app.id, version), bytes, 'application/zip');
  let releaseProof;
  if (release) {
    const prefix = `releases/${app.id}/${version.version}-${version.sha256}`;
    releaseProof = { keyId: release.keyId, manifest: `${prefix}/release.json`, signature: `${prefix}/release.sig` };
    for (const artifact of artifacts) await put(`${prefix}/${artifact.path}`, artifact.content, artifact.role === 'app' ? 'application/zip' : 'application/octet-stream');
    await put(releaseProof.manifest, raw, 'application/json; charset=utf-8');
    await put(releaseProof.signature, signature, 'application/octet-stream');
  }
  if (inspected.icon) await put(inspected.icon.key, inspected.icon.bytes, 'image/png');
  for (const shot of inspected.screenshots) await put(shot.key, shot.bytes, shot.contentType);
  const meta = {
    publishedAt: new Date().toISOString(),
    manifest: inspected.manifest,
    apiVersion: inspected.apiVersion,
    minAppVersion: inspected.minAppVersion,
    releaseNotes: inspected.releaseNotes,
    releaseNotesLocalized: inspected.releaseNotesLocalized,
    icon: inspected.icon?.key ?? null,
    about: inspected.about,
    screenshots: inspected.screenshots.map((shot) => shot.key),
    ...(releaseProof ? { release: releaseProof } : {}),
  };
  await put(metaKey(app.id, version), Buffer.from(JSON.stringify(meta)), 'application/json; charset=utf-8');
  log(`synced ${app.id}@${version.version}: ${counts.written} written, ${counts.same} already there`);
  return meta;
}

/** 下载站上的目录:下架的不在里面;每一版 = 索引仓那一行(仓、提交、sha、撤回)+ 它的 meta。 */
export function buildIndex(apps, metas, experts = []) {
  return {
    experts,
    apps: apps
      .filter((app) => !app.unlisted)
      .map((app) => ({
        id: app.id,
        ...(app.featured ? { featured: true } : {}),
        ...(app.firstRun ? { firstRun: true } : {}),
        deprecated: app.deprecated,
        versions: app.versions.map((version) => {
          const meta = metas.get(`${app.id}@${version.version}`);
          return {
            version: version.version,
            manifest: meta.manifest,
            apiVersion: meta.apiVersion,
            minAppVersion: meta.minAppVersion,
            releaseNotes: meta.releaseNotes,
            // 这一键之前发布的版本的 meta 里没有:不写,客户端回落到 releaseNotes。
            ...(meta.releaseNotesLocalized ? { releaseNotesLocalized: meta.releaseNotesLocalized } : {}),
            publishedAt: meta.publishedAt,
            sha256: version.sha256,
            bytes: version.bytes,
            bundle: bundleKey(app.id, version),
            icon: meta.icon,
            // 读不懂产品页内容的老客户端仍要这一键(它们的目录 schema 要它):老版本的 meta 里有,新登记的没有 README。
            readme: meta.readme ?? null,
            source: { repo: version.repo, path: version.path, commit: version.commit },
            ...(meta.release ? { release: meta.release } : {}),
            yanked: version.yanked,
          };
        }),
      })),
  };
}

/** 一个专家:头像、全文(这一版只写一次)。回它在目录里的那一行。目录里只有现在这一版;文件夹删掉 = 下架,已装的人留着自己那份。 */
async function syncExpert(client, dir, expert, dryRun) {
  await bundleSkills(expert);
  for (const { archive } of expert.skills) {
    if (archive) await putObject(client, MARKET_PREFIX + archive.path, archive.bytes, 'application/zip', dryRun);
  }
  await putObject(client, MARKET_PREFIX + expert.avatar.key, expert.avatar.bytes, expert.avatar.contentType, dryRun);
  await putObject(client, MARKET_PREFIX + expertKey(expert), expertDocument(expert), 'application/json; charset=utf-8', dryRun);
  return expertRow(expert, expertPublishedAt(dir, expert.id));
}

export async function sync({ client, dir = 'apps', expertsDir = join(dirname(dir), 'experts'), dryRun = false, log = console.log, loadContract = loadClientContract, rebuild = rebuildVersion }) {
  const apps = readApps(dir);
  const experts = readExperts(expertsDir);
  const { assets, galleries } = readArtwork(dir, apps);
  const metas = new Map();
  // 只有要写新 meta 时才取钉住的客户端规矩:一趟全是已发布版本的 sync 不碰网络。
  let contract;
  const contractOnce = async () => (contract ??= await loadContract());
  for (const app of apps) {
    for (const version of app.versions) {
      metas.set(`${app.id}@${version.version}`, await syncVersion(client, app, version, dryRun, log, contractOnce, rebuild));
    }
  }
  const expertRows = [];
  for (const expert of experts) expertRows.push(await syncExpert(client, expertsDir, expert, dryRun));
  const index = buildIndex(apps, metas, expertRows);
  // Only the catalog changes. Never rewrite version metadata, signed manifests, screenshots or packages.
  for (const app of index.apps) {
    const gallery = galleries.get(app.id);
    if (!gallery) continue;
    // A host may select any compatible release. An older gallery must not lose its last visible screenshot.
    const hidden = new Set(gallery.filter(row => row.hide).map(row => row.src));
    const screenshots = new Set();
    for (const version of app.versions) {
      const ref = `${app.id}@${version.version}`;
      const shots = metas.get(ref).screenshots ?? [];
      if (!version.yanked && shots.length && shots.every(key => hidden.has(key))) fail('Gallery hides every screenshot: ' + ref);
      for (const key of shots) screenshots.add(key);
    }
    for (const { src } of gallery) {
      if (!screenshots.has(src)) fail('Unknown gallery screenshot: ' + src);
    }
    app.gallery = gallery;
  }
  for (const image of assets) {
    const app = index.apps.find(row => row.id === image.id);
    if (!app) continue;
    await putObject(client, MARKET_PREFIX + image.key, image.bytes, image.mime, dryRun);
    app.cover = image.key;
  }
  await putObject(client, INDEX_KEY, Buffer.from(JSON.stringify(index)), 'application/json; charset=utf-8', dryRun);
  log(`index.json: ${index.apps.length} 个 App(下架的 ${apps.length - index.apps.length} 个不在里面),${index.experts.length} 个专家`);
  return index;
}

/**
 * 读回:下载站对外给的那份目录里,这一趟写的每个 App 的每一版、每个专家都在,缺一个就报红。带一次性的查询参数、no-cache 请求,
 * 绕过 CDN 的缓存(index.json 是 max-age=60)直接读源站 —— 读到缓存里的旧目录照样判绿,正是这一步要防的。
 */
export async function readBack({ index, fetch = globalThis.fetch, url = PUBLIC_INDEX_URL, nonce = `${Date.now()}`, log = console.log }) {
  const response = await fetch(`${url}?readback=${encodeURIComponent(nonce)}`, { headers: { 'Cache-Control': 'no-cache' } });
  if (!response.ok) fail(`读回 ${url} 失败:HTTP ${response.status}`);
  const served = await response.json();
  const refs = ({ apps, experts = [] }) => [
    ...apps.flatMap((app) => app.versions.map((version) => `${app.id}@${version.version}`)),
    ...experts.map((expert) => `experts/${expert.id}@${expert.version}`),
  ];
  const listed = new Set(refs(served));
  const missing = refs(index).filter((ref) => !listed.has(ref));
  if (missing.length > 0) fail(`下载站对外的目录里没有这一趟写的 ${missing.join(', ')}`);
  for (const app of index.apps) {
    const live = served.apps.find(row => row.id === app.id);
    if (app.cover !== live.cover || !isDeepStrictEqual(app.gallery, live.gallery)
      || app.versions.some(v => live.versions.find(other => other.version === v.version)?.icon !== v.icon))
      fail('Stale catalog artwork: ' + app.id);
  }
  log(served.apps.map((app) => `${app.id}@${app.versions.map((version) => version.version).join(',')}`).join('\n') || '(empty)');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values } = parseArgs({ options: { 'dry-run': { type: 'boolean', default: false }, dir: { type: 'string', default: 'apps' } } });
  const index = await sync({ client: ossClient(), dir: values.dir, dryRun: values['dry-run'] });
  if (!values['dry-run']) await readBack({ index, nonce: `${process.env.GITHUB_RUN_ID ?? 'local'}-${Date.now()}` });
}

// node --test scripts/ —— 源码仓用本地 git 仓代替 GitHub(GUGU_APPS_GIT_BASE),下载站用内存里的假 OSS。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { loadClientContract } from './client-contract.mjs';
import { bundleSkills, expertDocument, inspectExpertDir, pictureExtras, readExperts } from './experts.mjs';
import { inspectAppDir, packDir, sha256 } from './lib.mjs';
import { INDEX_KEY, putObject, readBack, sync } from './sync.mjs';

const work = mkdtempSync(join(tmpdir(), 'gugu-apps-test-'));
const sources = join(work, 'sources');
const index = join(work, 'index');
const scripts = new URL('.', import.meta.url).pathname;
const contractTransport = join(work, 'client-contract-transport.mjs');
const git = (cwd, ...args) => execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
const PNG_1x1 = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
let publicationApiVersion;
let contract;

/**
 * 一个源码仓 owner/probe:App 目录 apps/probe,每次 commit 回 sha。产品页内容在顶层 store/(不进包);`store` 改写它(null = 不写那一项)。
 * README.md、CHANGELOG.md 只给仓库看:写着,市场不读。
 */
function commitProbe(version, extra = {}, store = {}) {
  const dir = join(sources, 'owner', 'probe', 'apps', 'probe');
  rmSync(join(dir, 'store'), { recursive: true, force: true });
  mkdirSync(join(dir, 'store', 'screenshots'), { recursive: true });
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ apiVersion: publicationApiVersion, platforms: ['desktop'], id: 'probe', name: 'Probe', defaultLocale: 'en', subtitle: 'A probe', version, entry: 'index.html', icon: 'icon.png', engines: { gugu: '>=0.2.40' }, contributes: { tabs: [{ name: 'main', title: 'Main' }] }, ...extra }));
  writeFileSync(join(dir, 'index.html'), `<!doctype html><p>${version}</p>`);
  writeFileSync(join(dir, 'icon.png'), PNG_1x1);
  const files = { 'about.md': 'Probe probes.', 'whats-new.md': `第 ${version} 版`, 'screenshots/1-main.png': PNG_1x1, ...store };
  for (const [name, content] of Object.entries(files)) if (content !== null) writeFileSync(join(dir, 'store', name), content);
  writeFileSync(join(dir, 'README.md'), '# Probe\n\nFor the repository.\n');
  writeFileSync(join(dir, 'CHANGELOG.md'), `## ${version}\n\nrepository notes\n`);
  const repo = join(sources, 'owner', 'probe');
  git(repo, 'add', '-A');
  git(repo, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', version);
  return git(repo, 'rev-parse', 'HEAD');
}

async function recordFor(commit, version) {
  const dir = mkdtempSync(join(work, 'co-'));
  git(dir, 'init', '-q');
  git(dir, 'fetch', '-q', join(sources, 'owner', 'probe'), commit);
  git(dir, 'checkout', '-q', 'FETCH_HEAD');
  const bytes = await packDir(join(dir, 'apps', 'probe'));
  rmSync(dir, { recursive: true, force: true });
  return { version, repo: 'owner/probe', path: 'apps/probe', commit, sha256: sha256(bytes), bytes: bytes.byteLength, yanked: null };
}

function writeIndex(app) {
  writeFileSync(join(index, 'apps', `${app.id}.json`), `${JSON.stringify(app, null, 2)}\n`);
}
function commitIndex(message) {
  git(index, 'add', '-A');
  git(index, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '-m', message);
  return git(index, 'rev-parse', 'HEAD');
}
function runScript(name, args) {
  try {
    const out = execFileSync('node', [join(scripts, name), ...args], {
      cwd: index,
      env: { ...process.env, GUGU_APPS_GIT_BASE: sources, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import=${pathToFileURL(contractTransport).href}`.trim() },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { ok: true, out: out.toString() };
  } catch (error) {
    return { ok: false, out: `${error.stdout}${error.stderr}` };
  }
}
const verify = (base) => runScript('verify.mjs', base ? ['--base', base] : []);

/** 内存里的 OSS:只认 forbid-overwrite 与 ETag(=MD5)这两件 sync 依赖的事。 */
class FakeOss {
  objects = new Map();
  puts = [];
  requests = [];
  async put(key, bytes, { headers }) {
    this.requests.push(['PUT', key]);
    if (headers['x-oss-forbid-overwrite'] === 'true' && this.objects.has(key)) {
      throw Object.assign(new Error('exists'), { code: 'FileAlreadyExists', status: 409 });
    }
    this.puts.push(key);
    this.objects.set(key, Buffer.from(bytes));
  }
  async head(key) {
    this.requests.push(['HEAD', key]);
    if (!this.objects.has(key)) throw Object.assign(new Error('no'), { code: 'NoSuchKey', status: 404 });
    return { res: { headers: { etag: `"${createHash('md5').update(this.objects.get(key)).digest('hex').toUpperCase()}"` } } };
  }
  async get(key) {
    if (!this.objects.has(key)) throw Object.assign(new Error('no'), { code: 'NoSuchKey', status: 404 });
    return { content: this.objects.get(key) };
  }
}

let v1;
let v2;
/**
 * The download site as it is: 0.1.0 published before store/ (its meta, written then, has a README and no listing).
 * Published versions are never inspected again, so sync reads that meta as it stands.
 */
function publishedOss() {
  const oss = new FakeOss();
  oss.objects.set('market/meta/probe/0.1.0.json', Buffer.from(JSON.stringify({
    publishedAt: '2026-10-01T00:00:00.000Z', manifest: { id: 'probe', version: '0.1.0', apiVersion: 3 }, apiVersion: 3, minAppVersion: '0.2.40',
    releaseNotes: 'old', icon: null, readme: 'media/probe/readme-old.md',
  })));
  return oss;
}
before(async () => {
  // Fetch the pinned client sources once, recording each one the contract imports. Every CLI process executes those
  // exact bytes; there is no test copy of a rule.
  const sourcesByUrl = {};
  contract = await loadClientContract(async (url) => {
    const response = await fetch(url);
    assert.equal(response.ok, true, `pinned client contract ${url}: HTTP ${response.status}`);
    sourcesByUrl[url] = await response.text();
    return new Response(sourcesByUrl[url]);
  });
  publicationApiVersion = contract.EXTENSION_API_VERSION_MIN_SUPPORTED;
  writeFileSync(contractTransport, `const sources = ${JSON.stringify(sourcesByUrl)};\nglobalThis.fetch = async (url) => { if (!(String(url) in sources)) throw new Error('unexpected contract URL'); return new Response(sources[String(url)]); };\n`);
  mkdirSync(join(sources, 'owner', 'probe'), { recursive: true });
  git(join(sources, 'owner', 'probe'), 'init', '-q');
  v1 = await recordFor(commitProbe('0.1.0', { apiVersion: 3, platforms: undefined }), '0.1.0');
  v2 = await recordFor(commitProbe('0.2.0', {}, { 'whats-new.zh-CN.md': '第 0.2.0 版(中文)' }), '0.2.0');
  mkdirSync(join(index, 'apps'), { recursive: true });
  git(index, 'init', '-q');
  process.env.GUGU_APPS_GIT_BASE = sources;
});
after(() => rmSync(work, { recursive: true, force: true }));

test('打包可重复:隔几秒、换 mtime 再打(App 带子目录),sha256 不变', async () => {
  const dir = join(sources, 'owner', 'probe', 'apps', 'probe');
  const first = sha256(await packDir(dir));
  utimesSync(join(dir, 'index.html'), new Date(2001, 1, 1), new Date(2001, 1, 1));
  await new Promise((resolve) => setTimeout(resolve, 2100)); // zip 的时间精度是 2 秒
  assert.equal(sha256(await packDir(dir)), first);
});

test('verify:记录对得上就过;sha 错一位就红,并写出期望值与实际值', () => {
  writeIndex({ id: 'probe', unlisted: false, deprecated: null, versions: [v1] });
  const base = commitIndex('probe 0.1.0');
  assert.equal(verify().ok, true);
  const wrong = { ...v2, sha256: v2.sha256.slice(0, -1) + (v2.sha256.endsWith('0') ? '1' : '0') };
  writeIndex({ id: 'probe', unlisted: false, deprecated: null, versions: [v1, wrong] });
  const red = verify(base);
  assert.equal(red.ok, false);
  assert.match(red.out, new RegExp(`记录 sha256=${wrong.sha256}.*实际 sha256=${v2.sha256}`));
  writeIndex({ id: 'probe', unlisted: false, deprecated: null, versions: [v1, v2] });
  assert.equal(verify(base).ok, true);
});

test('verify:上过线的版本改 commit / 删掉 / 收回撤回都红;只加 yanked 可以', () => {
  writeIndex({ id: 'probe', unlisted: false, deprecated: null, versions: [{ ...v1, yanked: { reason: '坏了' } }] });
  const base = commitIndex('probe 0.1.0 yanked');
  writeIndex({ id: 'probe', unlisted: false, deprecated: null, versions: [{ ...v1, commit: v2.commit, yanked: { reason: '坏了' } }] });
  assert.match(verify(base).out, /上过线的版本不可变/);
  writeIndex({ id: 'probe', unlisted: false, deprecated: null, versions: [v2] });
  assert.match(verify(base).out, /上过线的版本不能删/);
  writeIndex({ id: 'probe', unlisted: false, deprecated: null, versions: [v1] });
  assert.match(verify(base).out, /撤回不能收回/);
  writeIndex({ id: 'probe', unlisted: false, deprecated: null, versions: [{ ...v1, yanked: { reason: '坏了' } }, v2] });
  assert.equal(verify(base).ok, true);
  commitIndex('probe 0.2.0');
});

test('verify:提交不在源码仓默认分支的历史里(只在 fork / 别的分支上)就红;默认分支上的照常绿', async () => {
  const repo = join(sources, 'owner', 'probe');
  const main = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD');
  git(repo, 'checkout', '-q', '-b', 'side');
  const sideOnly = await recordFor(commitProbe('0.3.0'), '0.3.0');
  git(repo, 'checkout', '-q', main);
  const app = JSON.parse(readFileSync(join(index, 'apps', 'probe.json'), 'utf8'));
  const base = git(index, 'rev-parse', 'HEAD');
  writeIndex({ ...app, versions: [...app.versions, sideOnly] });
  const red = verify(base);
  assert.equal(red.ok, false);
  assert.match(red.out, /不在 owner\/probe 默认分支的历史里/);
  writeIndex(app);
  assert.equal(verify(base).ok, true);
});

test('verify:新登记的一版照钉住的客户端 app-listing.ts 判 store/、照 manifest.ts 判 manifest:缺关于 / 关于里有图 / 没截图 / 缺新功能 / 缺副标题 / 给 agent 的一行话超长都红,齐了绿', async () => {
  const app = JSON.parse(readFileSync(join(index, 'apps', 'probe.json'), 'utf8'));
  const base = git(index, 'rev-parse', 'HEAD');
  const cases = [
    [{}, { 'about.md': null }, /store\/about\.md: missing/],
    [{}, { 'about.md': 'Look ![shot](screenshots/1-main.png)' }, /store\/about\.md: text only/],
    [{}, { 'screenshots/1-main.png': null }, /store\/screenshots\/: 1–8 images, found 0/],
    [{}, { 'whats-new.md': null }, /store\/whats-new\.md: missing/],
    [{ subtitle: undefined }, {}, /subtitle: a listed App needs one/],
    [{ localized: { 'zh-CN': { subtitle: '探针' } } }, {}, /store\/about\.zh-CN\.md: missing/],
    // 客户端解析不过的 manifest 会让整个 App 从它的市场里消失(kanban 1.5.0)。
    [{ contributes: { tabs: [{ name: 'main', title: 'Main' }], instructions: 'x'.repeat(161) } }, {}, /manifest\.json contributes\.instructions/],
  ];
  try {
    for (const [i, [extra, store, refusal]] of cases.entries()) {
      const version = `0.4.${i}`;
      writeIndex({ ...app, versions: [...app.versions, await recordFor(commitProbe(version, extra, store), version)] });
      const red = verify(base);
      assert.equal(red.ok, false, version);
      assert.match(red.out, refusal);
    }
    const fits = await recordFor(commitProbe('0.4.9', { localized: { 'zh-CN': { subtitle: '探针' } } }, { 'about.zh-CN.md': '探针。' }), '0.4.9');
    writeIndex({ ...app, versions: [...app.versions, fits] });
    assert.equal(verify(base).ok, true, '对照:两种语言的关于、截图、新功能都有');
  } finally {
    writeIndex(app);
  }
});

test('打包:源码顶层 store/ 不进包,改它不动 sha256;更深处叫 store 的目录照常进包', async () => {
  const dir = join(sources, 'owner', 'probe', 'apps', 'probe');
  const before = sha256(await packDir(dir));
  writeFileSync(join(dir, 'store', 'about.md'), 'changed');
  assert.equal(sha256(await packDir(dir)), before);
  mkdirSync(join(dir, 'lib', 'store'), { recursive: true });
  writeFileSync(join(dir, 'lib', 'store', 'state.js'), 'export {}');
  assert.notEqual(sha256(await packDir(dir)), before);
  rmSync(join(dir, 'lib'), { recursive: true, force: true });
});

test('publication: add-version and verify execute the same pinned platform rule; historical packages stay valid', async () => {
  const app = JSON.parse(readFileSync(join(index, 'apps', 'probe.json'), 'utf8'));
  const base = git(index, 'rev-parse', 'HEAD');
  const cases = [
    [{ platforms: undefined }, /declare desktop, phone, or both/],
    [{ platforms: ['phone', 'phone'] }, /duplicate platform/],
    [{ platforms: ['tablet'] }, /only desktop and phone are supported/],
    // Out of the pinned client's range either way: the client refuses it, so publication does too.
    [{ apiVersion: publicationApiVersion - 1 }, new RegExp(`apiVersion ${publicationApiVersion - 1} is an older App interface.*move the pin`)],
    [{ apiVersion: contract.EXTENSION_API_VERSION + 1 }, new RegExp(`apiVersion ${contract.EXTENSION_API_VERSION + 1} needs a newer gugu.*move the pin`)],
    [{ platforms: ['phone'], permissions: { capabilities: ['notifications'] } }, /phone does not support notifications/],
    // An agent capability does not make a phone page invalid; the client's schema wants what it gives agents named.
    [{ platforms: ['phone'], permissions: { capabilities: ['agents:tools'] }, contributes: { tabs: [{ name: 'main', title: 'Main' }], skills: 'skills', instructions: 'Read skill probe.' } }, null],
    [{ platforms: ['desktop'], permissions: { capabilities: ['notifications'] } }, null],
  ];
  try {
    for (const [i, [extra, refusal]] of cases.entries()) {
      const version = `0.6.${i}`;
      const record = await recordFor(commitProbe(version, extra), version);
      writeIndex({ ...app, versions: [...app.versions, record] });
      const checked = verify(base);
      writeIndex(app);
      const added = runScript('add-version.mjs', ['owner/probe', record.commit, 'apps/probe']);
      for (const result of [checked, added]) {
        assert.equal(result.ok, refusal === null, result.out);
        if (refusal) assert.match(result.out, refusal);
      }
      writeIndex(app);
    }
    assert.equal(verify(base).ok, true, 'the immutable API 3 package has no platforms and no store/, and is still accepted as history');
  } finally {
    writeIndex(app);
  }
});

test('本仓每个 App 的源码都照钉住的客户端规矩可上架(manifest、store/、subtitle、defaultLocale、平台)', () => {
  const root = new URL('../sources/', import.meta.url).pathname;
  for (const id of readdirSync(root)) {
    const dir = existsSync(join(root, id, 'app', 'manifest.json')) ? join(root, id, 'app') : join(root, id);
    const { version } = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
    assert.equal(inspectAppDir(dir, id, version, contract).manifest.id, id);
  }
});

test('putObject:market/ 以外一律拒绝,一个字节都不写', async () => {
  const oss = new FakeOss();
  for (const key of ['releases/desktop/latest/latest-mac.yml', 'market/../releases/x', 'marketing/x']) {
    await assert.rejects(putObject(oss, key, Buffer.from('x'), 'text/plain'), /拒绝写 market\/ 以外/);
  }
  assert.equal(oss.puts.length, 0);
});

test('putObject:同名同字节算写过;同名不同字节报红,❌ 覆盖;只有 index.json 能覆盖', async () => {
  const oss = new FakeOss();
  assert.equal(await putObject(oss, 'market/bundles/a/1.zip', Buffer.from('one'), 'application/zip'), 'written');
  assert.equal(await putObject(oss, 'market/bundles/a/1.zip', Buffer.from('one'), 'application/zip'), 'same');
  await assert.rejects(putObject(oss, 'market/bundles/a/1.zip', Buffer.from('two'), 'application/zip'), /字节不同/);
  assert.equal(oss.objects.get('market/bundles/a/1.zip').toString(), 'one');
  await putObject(oss, INDEX_KEY, Buffer.from('{"apps":[]}'), 'application/json');
  await putObject(oss, INDEX_KEY, Buffer.from('{"apps":[1]}'), 'application/json');
  assert.equal(oss.objects.get(INDEX_KEY).toString(), '{"apps":[1]}');
});

test('putObject:已存在的共享图片先 HEAD 核 ETag,同字节跳过、不同字节拒绝,都不发 PUT', async () => {
  const oss = new FakeOss();
  const key = 'market/media/office/shared.jpg';
  oss.objects.set(key, Buffer.from('shared image'));
  assert.equal(await putObject(oss, key, Buffer.from('shared image'), 'image/jpeg'), 'same');
  await assert.rejects(putObject(oss, key, Buffer.from('changed image'), 'image/jpeg'), /字节不同/);
  assert.deepEqual(oss.requests, [['HEAD', key], ['HEAD', key]]);
  assert.equal(oss.objects.get(key).toString(), 'shared image');
});

test('putObject:HEAD 404 才 PUT;index.json 直接 PUT;dry-run 不访问 OSS', async () => {
  const oss = new FakeOss();
  const key = 'market/media/office/new.jpg';
  // HEAD 的 404 响应没有错误正文,不一定带 NoSuchKey。
  oss.head = async (name) => {
    oss.requests.push(['HEAD', name]);
    throw Object.assign(new Error('missing'), { status: 404 });
  };
  assert.equal(await putObject(oss, key, Buffer.from('new image'), 'image/jpeg'), 'written');
  assert.equal(await putObject(oss, INDEX_KEY, Buffer.from('{}'), 'application/json'), 'written');
  assert.equal(await putObject(oss, 'market/dry-run', Buffer.from('x'), 'text/plain', true), 'written');
  assert.deepEqual(oss.requests, [['HEAD', key], ['PUT', key], ['PUT', INDEX_KEY]]);
});

test('putObject:HEAD 后才被别人写入时,PUT 仍禁止覆盖,再核 ETag 判断同字节或冲突', async () => {
  for (const racedBytes of ['same', 'different']) {
    const oss = new FakeOss();
    const key = 'market/media/office/race.jpg';
    const head = oss.head.bind(oss);
    oss.head = async (name) => {
      try {
        return await head(name);
      } catch (error) {
        oss.objects.set(name, Buffer.from(racedBytes));
        throw error;
      }
    };
    const result = putObject(oss, key, Buffer.from('same'), 'image/jpeg');
    if (racedBytes === 'same') assert.equal(await result, 'same');
    else await assert.rejects(result, /字节不同/);
    assert.deepEqual(oss.requests, [['HEAD', key], ['PUT', key], ['HEAD', key]]);
    assert.equal(oss.objects.get(key).toString(), racedBytes);
    assert.deepEqual(oss.puts, []);
  }
});

test('putObject:HEAD 权限 / 网络错误直接报错,不 PUT、不重试', async () => {
  for (const error of [Object.assign(new Error('forbidden'), { status: 403 }), new Error('socket hang up')]) {
    const oss = new FakeOss();
    const key = 'market/media/office/shared.jpg';
    oss.head = async (name) => {
      oss.requests.push(['HEAD', name]);
      throw error;
    };
    await assert.rejects(putObject(oss, key, Buffer.from('image'), 'image/jpeg'), (actual) => actual === error);
    assert.deepEqual(oss.requests, [['HEAD', key]]);
  }
});

test('sync:写齐包 / 图标 / 截图 / meta(关于、截图、新功能)/ index;重跑除 index 外 0 次写入;下架的不进 index', async () => {
  const appsDir = join(index, 'apps');
  const oss = publishedOss();
  const quiet = () => {};
  const first = await sync({ client: oss, dir: appsDir, log: quiet, loadContract: async () => contract });
  const keys = [...oss.objects.keys()].sort();
  assert.ok(keys.includes(`market/bundles/probe/0.2.0-${v2.sha256}.zip`));
  assert.ok(keys.some((key) => /^market\/media\/probe\/[0-9a-f]{64}\.png$/.test(key)));
  assert.ok(!keys.some((key) => /readme/.test(key)), 'README is the repository\'s, not the market\'s');
  assert.ok(keys.includes('market/meta/probe/0.2.0.json') && keys.includes(INDEX_KEY));
  const zip = oss.objects.get(`market/bundles/probe/0.2.0-${v2.sha256}.zip`);
  assert.equal(sha256(zip), v2.sha256);
  const meta = JSON.parse(oss.objects.get('market/meta/probe/0.2.0.json').toString());
  assert.deepEqual(meta.about, { en: 'Probe probes.' });
  assert.equal(meta.releaseNotes, '第 0.2.0 版');
  assert.deepEqual(meta.releaseNotesLocalized, { en: '第 0.2.0 版', 'zh-CN': '第 0.2.0 版(中文)' });
  assert.deepEqual(first.apps[0].versions[1].releaseNotesLocalized, meta.releaseNotesLocalized);
  assert.ok(!('releaseNotesLocalized' in first.apps[0].versions[0]), 'a meta published before the key adds none to the index');
  assert.equal(meta.screenshots.length, 1);
  assert.ok(oss.objects.has(`market/${meta.screenshots[0]}`));
  // Clients before App model v2 still parse every row: `readme` stays, null for a version without one.
  assert.equal(first.apps[0].versions[1].readme, null);
  assert.equal(first.apps[0].versions[0].readme, 'media/probe/readme-old.md', 'a published version\'s meta is read as it stands');
  assert.deepEqual(first.apps[0].versions.map((version) => [version.version, version.yanked]), [['0.1.0', { reason: '坏了' }], ['0.2.0', null]]);
  assert.equal(first.apps[0].versions[1].minAppVersion, '0.2.40');

  oss.puts = [];
  await sync({ client: oss, dir: appsDir, log: quiet, loadContract: async () => contract });
  assert.deepEqual(oss.puts, [INDEX_KEY]);

  const app = JSON.parse(readFileSync(join(appsDir, 'probe.json'), 'utf8'));
  writeIndex({ ...app, unlisted: true });
  const unlisted = await sync({ client: oss, dir: appsDir, log: quiet, loadContract: async () => contract });
  assert.deepEqual(unlisted.apps, []);
  assert.ok(oss.objects.has(`market/bundles/probe/0.2.0-${v2.sha256}.zip`), '下架不删文件');
  writeIndex(app);
});

test('sync:标了 firstRun 的在 index 里带 firstRun: true;没标 / 标 false 的不写这一键;写成别的值报红', async () => {
  const appsDir = join(index, 'apps');
  const oss = publishedOss();
  const quiet = () => {};
  const app = JSON.parse(readFileSync(join(appsDir, 'probe.json'), 'utf8'));
  try {
    writeIndex({ ...app, firstRun: true });
    assert.equal((await sync({ client: oss, dir: appsDir, log: quiet, loadContract: async () => contract })).apps[0].firstRun, true);
    writeIndex({ ...app, firstRun: false });
    assert.equal('firstRun' in (await sync({ client: oss, dir: appsDir, log: quiet, loadContract: async () => contract })).apps[0], false);
    writeIndex(app);
    assert.equal('firstRun' in (await sync({ client: oss, dir: appsDir, log: quiet, loadContract: async () => contract })).apps[0], false);
    writeIndex({ ...app, firstRun: 'yes' });
    await assert.rejects(sync({ client: oss, dir: appsDir, log: quiet }), /firstRun 是 true \/ false/);
  } finally {
    writeIndex(app);
  }
});

test('sync:标了 featured 的在 index 里带 featured: true;没标 / 标 false 的不写这一键;写成别的值报红', async () => {
  const appsDir = join(index, 'apps');
  const oss = publishedOss();
  const quiet = () => {};
  const app = JSON.parse(readFileSync(join(appsDir, 'probe.json'), 'utf8'));
  try {
    writeIndex({ ...app, featured: true });
    assert.equal((await sync({ client: oss, dir: appsDir, log: quiet, loadContract: async () => contract })).apps[0].featured, true);
    writeIndex({ ...app, featured: false });
    assert.equal('featured' in (await sync({ client: oss, dir: appsDir, log: quiet, loadContract: async () => contract })).apps[0], false);
    writeIndex(app);
    assert.equal('featured' in (await sync({ client: oss, dir: appsDir, log: quiet, loadContract: async () => contract })).apps[0], false);
    writeIndex({ ...app, featured: 'yes' });
    await assert.rejects(sync({ client: oss, dir: appsDir, log: quiet }), /featured 是 true \/ false/);
  } finally {
    writeIndex(app);
  }
});

test('sync:下载站上同名文件字节不同 → 报红,❌ 覆盖', async () => {
  const oss = publishedOss();
  const key = `market/bundles/probe/0.2.0-${v2.sha256}.zip`;
  oss.objects.set(key, Buffer.from('somebody else'));
  await assert.rejects(sync({ client: oss, dir: join(index, 'apps'), log: () => {} }), /字节不同/);
  assert.equal(oss.objects.get(key).toString(), 'somebody else');
  assert.equal(oss.objects.has(INDEX_KEY), false);
});

test('readBack:绕过缓存读源站;这一趟写的版本都在才绿,缺一个就红', async () => {
  const written = { apps: [{ id: 'a', versions: [{ version: '1.0.0' }, { version: '1.1.0' }] }] };
  const asked = [];
  const site = (apps) => async (url, init) => {
    asked.push({ url, cacheControl: init.headers['Cache-Control'] });
    return { ok: true, status: 200, json: async () => ({ apps }) };
  };
  await readBack({ index: written, fetch: site(written.apps), url: 'https://site/market/index.json', nonce: 'run-1', log: () => {} });
  assert.deepEqual(asked, [{ url: 'https://site/market/index.json?readback=run-1', cacheControl: 'no-cache' }]);
  const stale = [{ id: 'a', versions: [{ version: '1.0.0' }] }];
  await assert.rejects(readBack({ index: written, fetch: site(stale), url: 'https://site/market/index.json', log: () => {} }), /没有这一趟写的 a@1\.1\.0/);
  await assert.rejects(
    readBack({ index: written, fetch: async () => ({ ok: false, status: 503 }), url: 'https://site/market/index.json', log: () => {} }),
    /HTTP 503/
  );
});

// ── experts/ ──

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const TEXTS = { name: '校对', profession: '文字校对', description: '找出错字', tags: ['错字', '标点', '语气'], quickPrompts: ['看这段', '改标点', '哪里不顺'], summary: '逐句看一遍，标出要改的地方。' };
const EXPERT = { version: '1.0.0', author: '咕咕', category: 'content', defaultLocale: 'zh-CN', ...TEXTS, localized: { 'en-US': { ...TEXTS, name: 'Proofreader' } } };
const SKILL = '---\nname: house-style\ndescription: "Use it for: house style"\n---\n\n# House style\n';

/** `experts/proofreader/` in the index repository; null leaves a file out. */
function writeExpert(expert = {}, files = {}) {
  const dir = join(index, 'experts', 'proofreader');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, 'skills', 'house-style'), { recursive: true });
  const all = { 'expert.json': JSON.stringify({ ...EXPERT, ...expert }), 'EXPERT.md': '# 校对\n逐句看。\n', 'avatar.png': PNG, 'skills/house-style/SKILL.md': SKILL, ...files };
  for (const [name, content] of Object.entries(all)) if (content !== null) writeFileSync(join(dir, name), content);
  return dir;
}

test('experts: every published one passes its own check', () => {
  // Their pinned upstream folders are fetched from where they are, not from this test's local repositories.
  const base = process.env.GUGU_APPS_GIT_BASE;
  delete process.env.GUGU_APPS_GIT_BASE;
  let experts;
  try { experts = readExperts(join(scripts, '..', 'experts')); } finally { process.env.GUGU_APPS_GIT_BASE = base; }
  assert.ok(experts.length > 0);
  assert.equal(new Set(experts.map((expert) => expert.texts.name)).size, experts.length);
});

test('experts: a folder is refused for what an account could not install, and says each thing', () => {
  const problems = (expert, files) => {
    const dir = writeExpert(expert, files);
    try { inspectExpertDir(dir, 'proofreader'); } catch (error) { return error.message; }
    return null;
  };
  assert.equal(problems(), null);
  assert.match(problems({ category: 'cooking' }), /category: one of/);
  assert.match(problems({ tags: ['a', 'b'] }), /tags: exactly three/);
  assert.match(problems({ name: '校'.repeat(41) }), /name: 1–40/);
  assert.match(problems({ price: 1 }), /unknown fields price/);
  assert.match(problems({ localized: { 'en-US': { name: 'Only a name' } } }), /localized\.en-US\.summary/);
  assert.match(problems({}, { 'EXPERT.md': null }), /EXPERT\.md: missing/);
  assert.match(problems({}, { 'avatar.png': 'text' }), /avatar\.png: a PNG/);
  assert.match(problems({}, { 'avatar.webp': PNG }), /one picture named avatar/);
  assert.match(problems({}, { 'run.sh': 'x' }), /unknown files run\.sh/);
  assert.match(problems({}, { 'skills/house-style/SKILL.md': '# no front matter' }), /front matter/);
  assert.match(problems({}, { 'skills/house-style/source.json': '{"repo":"x"}' }), /source\.json: \{"repo"/);
  assert.match(problems({}, { 'skills/house-style/notes.md': '看\u200B看' }), /notes\.md: holds a character nobody sees/);
});

test('experts: a skill folder is one archive the document names', async () => {
  const dir = writeExpert({}, { 'skills/house-style/b.py': 'print(1)', 'skills/house-style/a.md': '# a' });
  const skill = async () => {
    const expert = await bundleSkills(inspectExpertDir(dir, 'proofreader'));
    return { expert, document: JSON.parse(expertDocument(expert)).skills[0] };
  };
  const { expert, document } = await skill();
  assert.deepEqual(expert.skills[0].files.map(([path]) => path), ['a.md', 'b.py']);
  assert.match(document.bundle.path, /^experts\/proofreader\/skills\/house-style-[0-9a-f]{64}\.zip$/);
  assert.equal(document.bundle.bytes, expert.skills[0].archive.bytes.byteLength);
  assert.deepEqual((await skill()).document, document);
  assert.throws(() => expertDocument(inspectExpertDir(dir, 'proofreader')), /not packed/);
  writeExpert();
  assert.equal('bundle' in (await skill()).document, false);
});

test('experts: a text is all visible and only text', () => {
  const problems = (expert, files) => {
    try { inspectExpertDir(writeExpert(expert, files), 'proofreader'); return ''; } catch (error) { return error.message; } finally { writeExpert(); }
  };
  const skill = (body) => ({ 'skills/house-style/SKILL.md': `---\nname: house-style\ndescription: d\n---\n\n${body}\n` });
  for (const character of ['\u200B', '\u202E', '\u00AD', '\uFEFF', '\u{E0041}', '\u3164', '\u2028', '\u0007', '\uFE01', '\u200D']) {
    const code = `U+${character.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`;
    assert.ok(problems({}, { 'EXPERT.md': `# 校对\n逐句${character}看` }).includes(`EXPERT.md: holds a character nobody sees, ${code}`), code);
    assert.ok(problems({}, skill(`# 看${character}看`)).includes(code), `skill ${code}`);
  }
  assert.match(problems({ localized: { 'en-US': { ...TEXTS, tags: ['a', 'b\u200Bb', 'c'] } } }), /expert\.json\.localized\.en-US\.tags\.1: holds/);
  for (const path of ['@/etc/hosts', '看@~/notes', '@./a', '@../a', '@.env', '@"/etc/hosts"', '@C:\\a']) {
    assert.match(problems({}, { 'EXPERT.md': `# 校对\n${path}` }), /EXPERT\.md: "@" straight before a path/, path);
    assert.match(problems({}, skill(path)), /skills\/house-style\.body: "@"/, path);
    assert.match(problems({ quickPrompts: ['看这段', path, '哪里不顺'] }), /quickPrompts\.1: "@"/, path);
  }
  for (const code of ['!`date`', '```!\ndate\n```', '- ```! date\n```', 'see ```! date\n```', '> ```!\n> date\n> ```', '~~~ !\ndate\n~~~']) assert.match(problems({}, skill(`# x\n${code}`)), /"!" straight before code/, code);
  assert.match(problems({ quickPrompts: ['看这段', '看 @notes', '哪里不顺'] }), /expert\.json\.quickPrompts: no "@"/);
  assert.match(problems({ localized: { 'en-US': { ...TEXTS, quickPrompts: ['a', 'b', 'see @notes'] } } }), /localized\.en-US\.quickPrompts: no "@"/);
  // Ordinary writing.
  const fine = '# 校对 👩‍💻 ❤️ 1️⃣\r\n\t写给 a@b.com，用 @types/node 和 @media；真好! `date`\n```sh\ndate\n```';
  assert.equal(problems({}, { 'EXPERT.md': fine, ...skill(fine) }), '');
});

test('experts: a picture holds nothing but the picture', () => {
  const chunk = (name, data) => { const size = Buffer.alloc(4); size.writeUInt32BE(data.length); return Buffer.concat([size, Buffer.from(name), data, Buffer.alloc(4)]); };
  const riff = (...parts) => Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBP'), ...parts.map(([name, data]) => { const size = Buffer.alloc(4); size.writeUInt32LE(data.length); return Buffer.concat([Buffer.from(name), size, data, Buffer.alloc(data.length % 2)]); })]);
  const segment = (marker, data) => { const size = Buffer.alloc(2); size.writeUInt16BE(data.length + 2); return Buffer.concat([Buffer.from([0xff, marker]), size, data]); };
  const jpeg = (...segments) => Buffer.concat([Buffer.from('ffd8', 'hex'), segment(0xe0, Buffer.from('4a46494600010100000100010000', 'hex')), ...segments, segment(0xda, Buffer.from('000000', 'hex')), Buffer.from('12ff0034ffd056', 'hex'), Buffer.from('ffd9', 'hex')]);
  const image = Buffer.from('abc');
  assert.deepEqual(pictureExtras(PNG, '.png'), []);
  assert.deepEqual(pictureExtras(Buffer.concat([PNG.subarray(0, 33), chunk('eXIf', image), chunk('tEXt', image), PNG.subarray(33)]), '.png'), ['eXIf', 'tEXt']);
  assert.deepEqual(pictureExtras(Buffer.concat([PNG, image]), '.png'), ['data after the picture']);
  assert.equal(pictureExtras(PNG.subarray(0, 50), '.png'), null);
  assert.deepEqual(pictureExtras(riff(['VP8X', image], ['VP8L', image]), '.webp'), []);
  assert.deepEqual(pictureExtras(riff(['VP8L', image], ['EXIF', image], ['XMP ', image]), '.webp'), ['EXIF', 'XMP']);
  assert.deepEqual(pictureExtras(jpeg(segment(0xe2, Buffer.from('ICC_PROFILE\0'))), '.jpg'), []);
  assert.deepEqual(pictureExtras(jpeg(segment(0xe1, Buffer.from('Exif\0\0')), segment(0xfe, image)), '.jpg'), ['APP1', 'comment']);
  assert.deepEqual(pictureExtras(Buffer.concat([jpeg(), image]), '.jpg'), ['data after the picture']);
  const adobe = Buffer.from('41646f6265006400000000', 'hex');
  assert.deepEqual(pictureExtras(jpeg(segment(0xee, Buffer.concat([adobe, Buffer.from([1])]))), '.jpg'), []);
  assert.deepEqual(pictureExtras(jpeg(segment(0xee, Buffer.concat([adobe, image])), segment(0xe0, Buffer.from('private\0text'))), '.jpg'), ['APP14', 'APP0']);
  const padded = jpeg(Buffer.from('ffff', 'hex'));
  assert.deepEqual(pictureExtras(Buffer.concat([padded.subarray(0, -2), Buffer.from('ffffffd9', 'hex')]), '.jpg'), []);
});

test('verify: a changed expert needs a newer version and says what is new', () => {
  writeExpert();
  const base = commitIndex('expert 1.0.0');
  assert.match(verify(base).out, /1 个专家/);
  writeExpert({ description: '找出错字和病句' });
  assert.match(verify(base).out, /version must be newer than 1\.0\.0/);
  writeExpert({ version: '1.1.0' });
  assert.match(verify(base).out, /whats-new\.md says/);
  writeExpert({ version: '1.1.0' }, { 'whats-new.md': '也看病句了' });
  assert.doesNotMatch(verify(base).out, /experts\//);
  // Whether it is featured is the market's own: nothing to update for those who installed it. With anything else, it is a change.
  writeExpert({ featured: true });
  assert.doesNotMatch(verify(base).out, /experts\//);
  writeExpert({ featured: true, author: '别人' });
  assert.match(verify(base).out, /version must be newer than 1\.0\.0/);
  writeExpert({ featured: true }, { 'EXPERT.md': '# 别的字' });
  assert.match(verify(base).out, /version must be newer than 1\.0\.0/);
  writeExpert();
});

test('sync: an expert\'s picture and document are written once; the index row names the document by its bytes; a removed folder leaves the index and keeps the file', async () => {
  const oss = publishedOss();
  const run = () => sync({ client: oss, dir: join(index, 'apps'), log: () => {}, loadContract: async () => contract });
  const [row] = (await run()).experts;
  const document = oss.objects.get(`market/${row.document}`);
  assert.deepEqual([row.document, row.sha256, row.bytes], [`experts/proofreader/1.0.0-${sha256(document).slice(0, 12)}.json`, sha256(document), document.byteLength]);
  assert.ok(oss.objects.has(`market/${row.avatar}`));
  assert.deepEqual(row.skills, [{ name: 'house-style', description: 'Use it for: house style' }]);
  assert.ok(!('body' in row), 'the index stays small: the text is in the document');
  assert.equal(JSON.parse(document).body, '# 校对\n逐句看。');
  assert.equal(JSON.parse(document).skills[0].body, '# House style');
  assert.ok(Date.parse(row.publishedAt) > 0);

  oss.puts = [];
  await run();
  assert.deepEqual(oss.puts, [INDEX_KEY]);

  rmSync(join(index, 'experts'), { recursive: true });
  assert.deepEqual((await run()).experts, []);
  assert.ok(oss.objects.has(`market/${row.document}`));

  // The id comes back at the version it had, with another text: published beside the old file, and Apps still publish.
  writeExpert({}, { 'EXPERT.md': '# 别的字' });
  const [again] = (await run()).experts;
  assert.notEqual(again.document, row.document);
  assert.equal(JSON.parse(oss.objects.get(`market/${again.document}`)).body, '# 别的字');
  assert.deepEqual(oss.objects.get(`market/${row.document}`), document);
  writeExpert();
});

test('readBack: an expert written in this run and not served is an error', async () => {
  const written = { apps: [], experts: [{ id: 'proofreader', version: '1.1.0' }] };
  const site = (experts) => async () => ({ ok: true, status: 200, json: async () => ({ apps: [], ...experts }) });
  await readBack({ index: written, fetch: site({ experts: written.experts }), log: () => {} });
  await assert.rejects(readBack({ index: written, fetch: site({}), log: () => {} }), /experts\/proofreader@1\.1\.0/);
});

test('catalog artwork is immutable media, independent of releases and reversible', async () => {
  const root = mkdtempSync(join(work, 'art-'));
  const dir = join(root, 'apps');
  const art = join(root, 'artwork');
  mkdirSync(dir);
  writeFileSync(join(dir, 'probe.json'), readFileSync(join(index, 'apps', 'probe.json')));
  const client = publishedOss();
  const publish = () => sync({ client, dir, log: () => {}, loadContract: async () => contract });
  const initial = await publish();
  const originals = new Map([...client.objects].filter(([name]) => name !== INDEX_KEY));
  const cover = readFileSync(new URL('../artwork/covers/day-calendar.jpg', import.meta.url));
  mkdirSync(join(art, 'covers'), { recursive: true });
  writeFileSync(join(art, 'covers', 'probe.jpg'), cover);
  const gallery = [{ src: 'media/probe/' + sha256(PNG_1x1) + '.png', zh: '查看记录', en: 'View records' }];
  writeFileSync(join(art, 'gallery.json'), JSON.stringify({ probe: gallery }));
  const updated = await publish();
  const app = updated.apps[0];
  assert.deepEqual(app.gallery, gallery);
  assert.equal(app.cover, 'media/probe/' + sha256(cover) + '.jpg');
  // The icon is the package's own: nothing under artwork/ can stand in for it.
  assert.deepEqual(app.versions.map(version => version.icon), initial.apps[0].versions.map(version => version.icon));
  assert.deepEqual(client.objects.get('market/' + app.cover), cover);
  for (const [key, bytes] of originals) assert.deepEqual(client.objects.get(key), bytes);
  await assert.rejects(readBack({ index: updated, fetch: async () => ({ ok: true, json: async () => initial }) }), /Stale catalog artwork/);
  client.puts = [];
  await publish();
  assert.deepEqual(client.puts, [INDEX_KEY]);
  writeFileSync(join(art, 'covers', 'probe.jpg'), Buffer.alloc(1024 * 1024 + 1));
  await assert.rejects(publish(), /Invalid market image/);
  rmSync(art, { recursive: true });
  assert.deepEqual(await publish(), initial);
});

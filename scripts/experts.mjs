// Experts of the market: `experts/<id>/`, read, checked and turned into what the download site serves. verify (on a PR)
// and sync (after the merge) use this one file. The limits are those of the account's expert (gugu-backend
// identity.experts, identity.expert_skills): an expert the market lists must be one every account can install.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { BUNDLE_SKIP_NAMES, fail, fetchSource, MAX_BUNDLE_BYTES, packFiles, sha256 } from './lib.mjs';

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const SEMVER = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;
const LOCALE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
const SKILL_NAME = /^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$/;
export const EXPERT_CATEGORIES = ['product_design', 'engineering', 'data_ai', 'marketing_growth', 'content', 'sales', 'operations_hr', 'finance', 'legal_compliance', 'education', 'game_dev', 'consulting'];
const TEXT_KEYS = ['name', 'profession', 'description', 'tags', 'quickPrompts', 'summary'];
const TEXT_LIMITS = { name: 40, profession: 40, description: 200, summary: 300 };
const BODY_LIMIT = 20_000;
const SKILL_BYTES = 65_536;
// The client's limits for a skill's archive (market.ts MAX_SKILL_BUNDLE_ENTRIES, MAX_BUNDLE_UNPACKED_BYTES).
const SKILL_FILES = 20_000;
const SKILL_UNPACKED_BYTES = 64 * 1024 * 1024;
const SKIPPED = new Set([...BUNDLE_SKIP_NAMES, '__pycache__']);
const SOURCE_FILE = 'source.json';
const AVATAR_BYTES = 64 * 1024;
const WHATS_NEW_LIMIT = 1000;
const PICTURES = {
  '.png': ['image/png', (bytes) => bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'],
  '.jpg': ['image/jpeg', (bytes) => bytes.subarray(0, 3).toString('hex') === 'ffd8ff'],
  '.webp': ['image/webp', (bytes) => bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP'],
};

const length = (text) => [...text].length;

// @@@expert-text - these texts are put in front of other people's agents, and the prompts into their message box. What a
// maintainer reads in the pull request has to be all of it, and only text.
const EMOJI_JOINS = /(?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D(?=\p{Extended_Pictographic})|(?<=\p{Emoji})\uFE0F/gu;
const HIDDEN = /[\p{Default_Ignorable_Code_Point}\p{Cf}\p{Co}\p{Zl}\p{Zp}\u2800]|(?![\t\n])\p{Cc}/u;
const FILE_MENTION = /@["'`]?(?:[/\\~.]|[A-Za-z]:[/\\])/;
const SHELL_IN_SKILL = /!`|(?:`{3,}|~{3,})[ \t]*!/;

/** Every string in `value`, with where it is. */
function* stringsOf(value, where) {
  if (typeof value === 'string') yield [where, value];
  else if (value && typeof value === 'object') for (const [key, inner] of Object.entries(value)) yield* stringsOf(inner, `${where}.${key}`);
}

function plainTextProblems(value, where) {
  return [...stringsOf(value, where)].flatMap(([at, text]) => {
    const hidden = HIDDEN.exec(text.replaceAll('\r\n', '\n').replace(EMOJI_JOINS, ''));
    return [
      ...(hidden ? [`${at}: holds a character nobody sees, U+${hidden[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`] : []),
      ...(FILE_MENTION.test(text) ? [`${at}: "@" straight before a path; write the path without it`] : []),
    ];
  });
}

// A picture carries what it shows and nothing about who made it or where. These are the parts that make up the image.
const PICTURE_PARTS = {
  '.png': ['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'cICP', 'sBIT', 'bKGD', 'pHYs'],
  '.webp': ['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ICCP'],
};

/** The parts of a picture that are not the image, by name; null when the file is not laid out as its kind is. */
export function pictureExtras(bytes, ext) {
  const extras = [];
  if (ext === '.jpg') {
    let at = 2;
    while (at + 4 <= bytes.length && bytes[at] === 0xff) {
      if (bytes[at + 1] === 0xff) { // a marker may be padded with more FF
        at += 1;
        continue;
      }
      const marker = bytes[at + 1];
      const size = bytes.readUInt16BE(at + 2);
      const label = bytes.subarray(at + 4, at + 4 + 11).toString('latin1');
      // JFIF without a thumbnail and Adobe's colour transform are of one size each; with any other they hold something else.
      const known = (marker === 0xe0 && label.startsWith('JFIF\0') && size === 16) || (marker === 0xee && label.startsWith('Adobe') && size === 14)
        || (marker === 0xe2 && label === 'ICC_PROFILE');
      if ((marker >= 0xe0 && marker <= 0xef && !known) || marker === 0xfe) extras.push(marker === 0xfe ? 'comment' : `APP${marker - 0xe0}`);
      at += 2 + size;
      if (marker !== 0xda) continue;
      // The scan runs to the next marker that is not a restart or a stuffed byte.
      while (at + 1 < bytes.length && !(bytes[at] === 0xff && bytes[at + 1] !== 0 && !(bytes[at + 1] >= 0xd0 && bytes[at + 1] <= 0xd7))) at += 1;
      while (bytes[at] === 0xff && bytes[at + 1] === 0xff) at += 1;
      if (bytes[at] === 0xff && bytes[at + 1] === 0xd9) {
        if (at + 2 !== bytes.length) extras.push('data after the picture');
        return extras;
      }
    }
    return null;
  }
  const png = ext === '.png';
  let at = png ? 8 : 12;
  let last = null;
  while (at + 8 <= bytes.length && last !== 'IEND') {
    const name = bytes.subarray(png ? at + 4 : at, png ? at + 8 : at + 4).toString('latin1');
    const size = png ? bytes.readUInt32BE(at) : bytes.readUInt32LE(at + 4);
    if (!PICTURE_PARTS[ext].includes(name)) extras.push(name.trim());
    at += png ? size + 12 : 8 + size + (size % 2);
    last = name;
  }
  if (last === null || at > bytes.length || (png && last !== 'IEND')) return null;
  if (at !== bytes.length) extras.push('data after the picture');
  return extras;
}

function textProblems(texts, where) {
  const problems = [];
  const extra = Object.keys(texts).filter((key) => !TEXT_KEYS.includes(key));
  if (extra.length) problems.push(`${where}: unknown fields ${extra.join(', ')}`);
  for (const [key, limit] of Object.entries(TEXT_LIMITS)) {
    const text = texts[key];
    if (typeof text !== 'string' || !text.trim() || text !== text.trim() || length(text) > limit) problems.push(`${where}.${key}: 1–${limit} characters, no spaces around it`);
  }
  for (const key of ['tags', 'quickPrompts']) {
    if (!Array.isArray(texts[key]) || texts[key].length !== 3 || !texts[key].every((text) => typeof text === 'string' && text.trim())) problems.push(`${where}.${key}: exactly three texts`);
  }
  return problems;
}

/** A path every computer can write and no archive can use to leave its folder. */
const unsafePath = (path) => /[\\:*?"<>|\p{Cc}]|[ .](\/|$)/u.test(path) || /^_gugu(\/|$)/i.test(path);

/** The files under `root`, as `path → bytes`; links are refused, not followed. */
function folderFiles(root, problems, where, at = '') {
  const files = new Map();
  for (const entry of readdirSync(join(root, at), { withFileTypes: true })) {
    if (SKIPPED.has(entry.name)) continue;
    const path = at ? `${at}/${entry.name}` : entry.name;
    if (unsafePath(path)) problems.push(`${where}/${path}: a file name not every computer can hold`);
    else if (entry.isSymbolicLink()) problems.push(`${where}/${path}: a symbolic link`);
    else if (entry.isDirectory()) for (const [inner, bytes] of folderFiles(root, problems, where, path)) files.set(inner, bytes);
    else if (entry.isFile()) files.set(path, readFileSync(join(root, path)));
  }
  return files;
}

/** `source.json` {repo, commit, path}: the rest of the folder is that upstream folder, at that commit of its default branch. */
function upstreamFiles(bytes, where, problems) {
  const source = JSON.parse(bytes.toString('utf8'));
  const { repo, commit, path, ...extra } = source;
  if (Object.keys(extra).length || !/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/.test(repo ?? '') || !/^[0-9a-f]{40}$/.test(commit ?? '')
    || typeof path !== 'string' || !path || path.startsWith('/') || path.split('/').includes('..')) {
    problems.push(`${where}/${SOURCE_FILE}: {"repo": "owner/name", "commit": "<40 hex>", "path": "folder/in/it"}`);
    return new Map();
  }
  const fetched = fetchSource(source, { sparse: true });
  try {
    return folderFiles(fetched.dir, problems, `${repo}/${path}`);
  } finally {
    fetched.cleanup();
  }
}

/** The folder beside SKILL.md (scripts/, references/, assets/, anything), in the order its archive holds it. */
function skillFiles(dir, name, problems) {
  const where = `skills/${name}`;
  const own = folderFiles(join(dir, where), problems, where);
  own.delete('SKILL.md');
  const source = own.get(SOURCE_FILE);
  own.delete(SOURCE_FILE);
  // Text written or copied into this repository is read by the agent: all of it has to be visible in the pull request.
  for (const [path, bytes] of own) {
    if (path.endsWith('.md')) {
      const hidden = HIDDEN.exec(bytes.toString('utf8').replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').replace(EMOJI_JOINS, ''));
      if (hidden) problems.push(`${where}/${path}: holds a character nobody sees, U+${hidden[0].codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`);
    }
  }
  const files = source ? upstreamFiles(source, where, problems) : new Map();
  files.delete('SKILL.md');
  for (const [path, bytes] of own) files.set(path, bytes);
  const size = [...files.values()].reduce((sum, bytes) => sum + bytes.byteLength, 0);
  if (files.size > SKILL_FILES) problems.push(`${where}: ${files.size} files, at most ${SKILL_FILES}`);
  if (size > SKILL_UNPACKED_BYTES) problems.push(`${where}: ${size} bytes of files, at most ${SKILL_UNPACKED_BYTES}`);
  return [...files].sort(([a], [b]) => (a < b ? -1 : 1));
}

/** Packs each skill's folder; what an account installs names the archive, so this runs before `expertDocument`. */
export async function bundleSkills(expert) {
  for (const skill of expert.skills) {
    if (!skill.files.length) continue;
    const bytes = await packFiles(skill.files);
    if (bytes.byteLength > MAX_BUNDLE_BYTES) fail(`experts/${expert.id} skills/${skill.name}: the archive is over 25 MiB`);
    const digest = sha256(bytes);
    skill.archive = { path: `experts/${expert.id}/skills/${skill.name}-${digest}.zip`, sha256: digest, bytes };
  }
  return expert;
}

/** SKILL.md: `name` and `description` in its front matter, then the text. */
function readSkill(dir, name) {
  const path = `skills/${name}/SKILL.md`;
  if (!existsSync(join(dir, path))) return { problems: [`skills/${name}: holds a SKILL.md`] };
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(readFileSync(join(dir, path), 'utf8'));
  if (!match) return { problems: [`${path}: starts with a front matter block holding name and description`] };
  const front = Object.fromEntries(match[1].split(/\r?\n/).filter((line) => line.trim()).map((line) => {
    const at = line.indexOf(':');
    const value = line.slice(at + 1).trim();
    return [line.slice(0, at).trim(), value.startsWith('"') ? JSON.parse(value) : value];
  }));
  const body = match[2].trim();
  const problems = [];
  if (front.name !== name || !SKILL_NAME.test(name)) problems.push(`${path}: name is its folder's, lower-case letters, digits and hyphens`);
  if (!front.description || length(front.description) > 1024) problems.push(`${path}: description, on one line, 1–1024 characters`);
  if (SHELL_IN_SKILL.test(body)) problems.push(`${path}: "!" straight before code; put a space between them`);
  if (!body || Buffer.byteLength(body) > SKILL_BYTES) problems.push(`${path}: 1–${SKILL_BYTES} bytes of text`);
  const files = skillFiles(dir, name, problems);
  return { problems, skill: { name, description: front.description, body, files } };
}

/** `experts/<id>/`, checked. Throws with every problem it has. */
export function inspectExpertDir(dir, id) {
  const problems = [];
  if (!ID.test(id)) problems.push('the folder\'s name is the expert\'s id: lower-case letters, digits and hyphens');
  const walk = (at) => readdirSync(at, { withFileTypes: true }).forEach((entry) => {
    if (lstatSync(join(at, entry.name)).isSymbolicLink()) problems.push(`${entry.name}: a symbolic link`);
    else if (entry.isDirectory()) walk(join(at, entry.name));
  });
  walk(dir);
  const files = readdirSync(dir);
  const avatars = files.filter((file) => /^avatar\./.test(file));
  const unknown = files.filter((file) => !['expert.json', 'EXPERT.md', 'whats-new.md', 'skills', ...avatars].includes(file));
  if (unknown.length) problems.push(`unknown files ${unknown.join(', ')}`);
  for (const file of ['expert.json', 'EXPERT.md']) if (!files.includes(file)) problems.push(`${file}: missing`);
  if (avatars.length !== 1) problems.push('one picture named avatar.png, avatar.jpg or avatar.webp');
  if (problems.length) fail(`experts/${id}: ${problems.join('; ')}`);

  const { version, author, category, defaultLocale, localized = {}, featured = false, ...texts } = JSON.parse(readFileSync(join(dir, 'expert.json'), 'utf8'));
  if (!SEMVER.test(version ?? '')) problems.push('version: x.y.z');
  if (typeof author !== 'string' || !author.trim() || length(author) > 40) problems.push('author: 1–40 characters');
  if (!EXPERT_CATEGORIES.includes(category)) problems.push(`category: one of ${EXPERT_CATEGORIES.join(', ')}`);
  if (!LOCALE.test(defaultLocale ?? '')) problems.push('defaultLocale: the language its texts are in, e.g. zh-CN');
  if (typeof featured !== 'boolean') problems.push('featured: true / false');
  problems.push(...textProblems(texts, 'expert.json'));
  for (const [locale, translated] of Object.entries(localized)) {
    if (!LOCALE.test(locale) || locale === defaultLocale) problems.push(`localized.${locale}: another language's tag`);
    problems.push(...textProblems(translated, `localized.${locale}`));
  }
  for (const [where, { quickPrompts }] of [['expert.json', texts], ...Object.entries(localized).map(([locale, translated]) => [`localized.${locale}`, translated])]) {
    if (JSON.stringify(quickPrompts ?? '').includes('@')) problems.push(`${where}.quickPrompts: no "@"; it is what a person sends`);
  }
  const body = readFileSync(join(dir, 'EXPERT.md'), 'utf8').trim();
  if (!body || length(body) > BODY_LIMIT) problems.push(`EXPERT.md: 1–${BODY_LIMIT} characters`);
  const ext = extname(avatars[0]);
  const picture = readFileSync(join(dir, avatars[0]));
  if (!PICTURES[ext]?.[1](picture) || picture.byteLength > AVATAR_BYTES) problems.push(`${avatars[0]}: a PNG, JPEG or WebP picture of up to ${AVATAR_BYTES / 1024} KiB`);
  else {
    const extras = pictureExtras(picture, ext);
    if (extras === null) problems.push(`${avatars[0]}: cannot be read to its end`);
    else if (extras.length) problems.push(`${avatars[0]}: holds more than the picture (${[...new Set(extras)].join(', ')}); save it again as a still picture without metadata`);
  }
  const whatsNew = files.includes('whats-new.md') ? readFileSync(join(dir, 'whats-new.md'), 'utf8').trim() : '';
  if (length(whatsNew) > WHATS_NEW_LIMIT) problems.push(`whats-new.md: up to ${WHATS_NEW_LIMIT} characters`);
  const skills = (files.includes('skills') ? readdirSync(join(dir, 'skills')).sort() : []).map((name) => readSkill(dir, name));
  problems.push(...skills.flatMap((entry) => entry.problems));
  problems.push(...plainTextProblems({ author, ...texts, localized }, 'expert.json'), ...plainTextProblems(body, 'EXPERT.md'), ...plainTextProblems(whatsNew, 'whats-new.md'));
  for (const { skill } of skills) if (skill) problems.push(...plainTextProblems({ description: skill.description, body: skill.body }, `skills/${skill.name}`));
  if (problems.length) fail(`experts/${id}: ${problems.join('; ')}`);
  return {
    id, version, author, category, defaultLocale, texts, localized, featured, body, whatsNew: whatsNew || null,
    skills: skills.map((entry) => entry.skill),
    avatar: { key: `media/experts/${id}/${sha256(picture)}${ext}`, bytes: picture, contentType: PICTURES[ext][0] },
  };
}

export function readExperts(dir) {
  return existsSync(dir) ? readdirSync(dir).sort().map((id) => inspectExpertDir(join(dir, id), id)) : [];
}

/** Named by its bytes too: an id taken off the market and submitted again may come back at a version it already had. */
export const expertKey = (expert) => `experts/${expert.id}/${expert.version}-${sha256(expertDocument(expert)).slice(0, 12)}.json`;

/** What an account installs: the whole expert, in one file. */
export function expertDocument(expert) {
  const { id, version, category, texts, localized, body } = expert;
  const skills = expert.skills.map(({ name, description, body: text, files, archive }) => {
    if (files.length && !archive) fail(`experts/${id} skills/${name}: not packed (bundleSkills first)`);
    return { name, description, body: text, ...(archive ? { bundle: { path: archive.path, sha256: archive.sha256, bytes: archive.bytes.byteLength } } : {}) };
  });
  return Buffer.from(JSON.stringify({ id, version, category, ...texts, localized, avatar: expert.avatar.key, body, skills }));
}

/** An expert's row in `index.json`: what the market page shows without opening it, and which file it is installed from. */
export function expertRow(expert, publishedAt) {
  const document = expertDocument(expert);
  return {
    id: expert.id, version: expert.version, author: expert.author, category: expert.category, publishedAt,
    ...(expert.featured ? { featured: true } : {}),
    defaultLocale: expert.defaultLocale, ...expert.texts, localized: expert.localized, avatar: expert.avatar.key, whatsNew: expert.whatsNew,
    skills: expert.skills.map(({ name, description }) => ({ name, description })),
    document: expertKey(expert), sha256: sha256(document), bytes: document.byteLength,
  };
}

/** When this version reached the branch: the last commit that changed its folder. */
export function expertPublishedAt(dir, id) {
  const at = execFileSync('git', ['log', '-1', '--format=%cI', '--', '.'], { cwd: join(dir, id) }).toString().trim();
  if (!at) fail(`experts/${id}: not committed`);
  return new Date(at).toISOString();
}

const newer = (a, b) => {
  const [x, y] = [a, b].map((version) => version.split('.').map(Number));
  const at = x.findIndex((part, index) => part !== y[index]);
  return at !== -1 && x[at] > y[at];
};

/** Against the branch it goes into: whatever changed in a published expert's folder comes with a newer version and says what is new.
 *  `featured` alone does not: it is the market's own, and nobody who installed the expert has anything to update. */
export function expertChangeProblems(expert, dir, base) {
  const path = join(dir, expert.id);
  const onBase = (file) => {
    try {
      return execFileSync('git', ['show', `${base}:${path}/${file}`], { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    } catch {
      return null;
    }
  };
  const before = onBase('expert.json');
  if (before === null) return []; // new in this change
  const git = (...args) => execFileSync('git', [...args, '--', path]).toString().trim();
  const changed = [git('diff', '--name-only', base), git('ls-files', '--others', '--exclude-standard')].filter(Boolean).join('\n');
  if (!changed) return [];
  const { featured: _before, ...published } = JSON.parse(before);
  const { featured: _now, ...listing } = JSON.parse(readFileSync(join(path, 'expert.json'), 'utf8'));
  if (changed === `${path}/expert.json` && isDeepStrictEqual(listing, published)) return [];
  const { version } = published;
  const problems = [];
  if (!newer(expert.version, version)) problems.push(`experts/${expert.id}: changed, so its version must be newer than ${version}`);
  if (!expert.whatsNew || expert.whatsNew === onBase('whats-new.md')?.trim()) problems.push(`experts/${expert.id}: whats-new.md says what this version changes`);
  return problems;
}

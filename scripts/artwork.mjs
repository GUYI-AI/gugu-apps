// Editorial images belong to the catalog, independently of a particular installable release.
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fail, sha256 } from './lib.mjs';

const types = {
  icons: { extension: '.png', mime: 'image/png', limit: 32 * 1024 },
  covers: { extension: '.jpg', mime: 'image/jpeg', limit: 1024 * 1024 },
};

export function readArtwork(appsDir, apps) {
  const root = join(dirname(appsDir), 'artwork');
  const assets = [];
  if (!existsSync(root)) return assets;
  if (!lstatSync(root).isDirectory()) fail('Expected an artwork directory');
  const ids = new Set(apps.map(app => app.id));
  for (const dir of readdirSync(root)) {
    if (dir === 'replacements.json') continue;
    const folder = join(root, dir);
    if (!Object.hasOwn(types, dir) || !lstatSync(folder).isDirectory()) fail('Unknown artwork directory: ' + dir);
    const { extension, mime, limit } = types[dir];
    for (const file of readdirSync(folder)) {
      const id = file.slice(0, -extension.length);
      const path = join(folder, file);
      const stat = lstatSync(path);
      if (!ids.has(id) || !file.endsWith(extension) || !stat.isFile() || stat.size > limit) fail('Invalid market image: ' + path);
      const bytes = readFileSync(path);
      if (dir === 'icons') {
        if (bytes.length < 33 || bytes.toString('hex', 0, 8) !== '89504e470d0a1a0a' || bytes.toString('ascii', 12, 16) !== 'IHDR')
          fail('Expected a PNG: ' + path);
        const width = bytes.readUInt32BE(16);
        if (!width || width !== bytes.readUInt32BE(20) || width > 512) fail('Expected a square icon up to 512 px: ' + path);
      } else if (bytes.toString('hex', 0, 3) !== 'ffd8ff' || bytes.subarray(-2).toString('hex') !== 'ffd9') {
        fail('Expected a JPEG: ' + path);
      }
      assets.push({ id, dir, key: 'media/' + id + '/' + sha256(bytes) + extension, bytes, mime });
    }
  }
  // Older releases sometimes put a promotional poster in the screenshot strip.
  // Only an exact match may be replaced. Never infer a poster from its position.
  const file = join(root, 'replacements.json');
  if (existsSync(file)) {
    const stat = lstatSync(file);
    if (!stat.isFile() || stat.size > 65536) fail('Invalid artwork replacements file');
    const replacements = JSON.parse(readFileSync(file, 'utf8'));
    for (const [id, name] of Object.entries(replacements)) {
      const cover = assets.find(asset => asset.dir === 'covers' && asset.id === id);
      if (!cover || typeof name !== 'string' || !/^[0-9a-f]{64}\.(png|jpe?g)$/.test(name)) fail('Invalid replaced poster: ' + id);
      cover.replaces = 'media/' + id + '/' + name;
    }
  }
  return assets;
}

// Editorial images belong to the catalog, independently of a particular installable release.
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { fail, sha256 } from './lib.mjs';

const types = {
  icons: { extension: '.png', mime: 'image/png', limit: 32 * 1024 },
  covers: { extension: '.jpg', mime: 'image/jpeg', limit: 1024 * 1024 },
};

const src = z.string().regex(/^media\/[a-z0-9-]+\/[0-9a-f]{64}\.(png|jpe?g)$/);
const title = z.string().min(1).max(80).refine(text => text === text.trim() && !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(text));
const gallerySchema = z.array(z.union([
  z.strictObject({ src, zh: title, en: title }),
  z.strictObject({ src, hide: z.literal(true) }),
  z.strictObject({ src }),
])).min(1).max(8);

function readGalleries(path, ids) {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.size > 65536) fail('Invalid gallery file: ' + path);
  const entries = JSON.parse(readFileSync(path, 'utf8'));
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) fail('Expected a gallery map: ' + path);
  const galleries = new Map();
  for (const [id, rows] of Object.entries(entries)) {
    if (!ids.has(id) || !gallerySchema.safeParse(rows).success) fail('Invalid gallery: ' + id);
    if (rows.every(row => row.hide)) fail('Gallery must keep a screenshot: ' + id);
    const seen = new Set();
    for (const { src } of rows) {
      if (!src.startsWith('media/' + id + '/') || seen.has(src)) fail('Invalid or duplicate gallery screenshot: ' + src);
      seen.add(src);
    }
    galleries.set(id, rows);
  }
  return galleries;
}

export function readArtwork(appsDir, apps) {
  const root = join(dirname(appsDir), 'artwork');
  const artwork = { assets: [], galleries: new Map() };
  if (!existsSync(root)) return artwork;
  if (!lstatSync(root).isDirectory()) fail('Expected an artwork directory');
  const ids = new Set(apps.map(app => app.id));
  for (const dir of readdirSync(root)) {
    if (dir === 'gallery.json') {
      artwork.galleries = readGalleries(join(root, dir), ids);
      continue;
    }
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
      artwork.assets.push({ id, dir, key: 'media/' + id + '/' + sha256(bytes) + extension, bytes, mime });
    }
  }
  return artwork;
}

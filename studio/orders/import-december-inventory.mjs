import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { paddedPhoto } from '../padded-photo.mjs';

const folder = join(import.meta.dirname, '../content/inventory-2026-12-09');
const stage = 'tdh_inventory_20261209';
const id = (kind, number) => `dc26a109-de09-4000-800${kind}-${String(number).padStart(12, '0')}`;
const sql = value => typeof value === 'number' ? String(value) : `'${value.replaceAll("'", "''")}'`;
const fields = values => values.map(sql).join(', ');
const numberedName = item => `${item.name} #${item.number}`;

const items = JSON.parse(await readFile(join(folder, 'inventory.json'), 'utf8'));
const regular = items.filter(item => item.stock === 'regular');
const bargain = items.filter(item => item.stock === 'bargain-bin');
const total = listings => listings.reduce((sum, item) => sum + item.priceMinor, 0);
if (items.length !== 5 || items.some((item, index) => item.number !== index + 12) ||
    regular.length !== 3 || total(regular) !== 9500 || bargain.length !== 2 || total(bargain) !== 4500) {
  throw new Error('Expected five listings numbered 12–16 with $95 in Regular Stock and $45 in Bargain Bin.');
}

const normalizeName = name => name.toLowerCase().replace(/#\s*\d+\s*$/, '')
  .replace(/\bhandmade\b|\b(?:tie|tye)[ -]+dye\b/g, '').replace(/[^a-z0-9]/g, '');

export function checkInventory(existing) {
  const newIds = new Set(items.map(item => id(1, item.number)));
  const older = existing.filter(listing => !newIds.has(listing.id));
  const highest = Math.max(11, ...older.map(listing => Number(listing.name.match(/#\s*(\d+)\b/)?.[1] ||
    listing.slug.match(/-item-(\d+)$/)?.[1] || 0)));
  if (highest >= items[0].number) throw new Error(`Inventory number #${highest} is already in use. Review the numbering before importing.`);
  for (const item of items) {
    if (older.some(listing => listing.slug === item.slug || normalizeName(listing.name) === normalizeName(item.name))) {
      throw new Error(`Check for an existing listing before importing ${numberedName(item)}.`);
    }
  }
}

function loadBytes(statements, key, bytes) {
  statements.push(`INSERT INTO ${stage} VALUES (${sql(key)}, X'')`);
  for (let offset = 0; offset < bytes.length; offset += 32_000) {
    const chunk = bytes.subarray(offset, offset + 32_000).toString('hex');
    statements.push(`UPDATE ${stage} SET bytes = CAST(bytes || X'${chunk}' AS BLOB) WHERE id = ${sql(key)}`);
  }
}

export async function inventorySql() {
  const load = [`CREATE TABLE ${stage} (id TEXT PRIMARY KEY, bytes BLOB NOT NULL)`];
  const publish = [];
  const timestamp = Date.now();
  for (const item of items) {
    const listing = id(1, item.number);
    const existing = `SELECT 1 FROM shop_listings WHERE id = ${sql(listing)} AND slug = ${sql(item.slug)} AND edit_key = id`;
    const photos = [];
    const photoStatements = [];
    for (const [index, entry] of item.photos.entries()) {
      const photoId = id(2, item.number * 10 + index + 1);
      const socialId = `${photoId}-social`;
      const original = await readFile(join(folder, entry.file));
      const metadata = await sharp(original).metadata();
      if (metadata.format !== 'jpeg' || createHash('sha256').update(original).digest('hex') !== entry.sha256) {
        throw new Error(`The original listing photograph did not match the approved file ${entry.file}.`);
      }
      const { width, height } = metadata.autoOrient;
      photos.push({ id: photoId, alt: entry.alt, width, height, mime: 'image/jpeg' });
      loadBytes(load, photoId, original);
      loadBytes(load, socialId, await paddedPhoto(original));
      photoStatements.push(`INSERT INTO shop_listing_photos (id, listing_id, alt, width, height, data, published)
        SELECT ${fields([photoId, listing, entry.alt, width, height])}, bytes, 1 FROM ${stage}
        WHERE id = ${sql(photoId)} AND EXISTS (${existing}) ON CONFLICT DO NOTHING`,
      `INSERT INTO shop_listing_social_images (photo_id, data) SELECT ${sql(photoId)}, bytes FROM ${stage}
        WHERE id = ${sql(socialId)} AND EXISTS (${existing}) ON CONFLICT DO NOTHING`);
    }
    publish.push(`INSERT INTO shop_listings (id, slug, created_at, edit_key, updated_at, status, name, description,
      product, design, category, option_id, size, quantity, price, custom, photo_ids)
      VALUES (${fields([listing, item.slug, timestamp - item.number, listing, timestamp, 'available', numberedName(item), item.description,
        item.product, item.design, item.category, '', item.size, 1, item.priceMinor, 0, JSON.stringify(photos)])}) ON CONFLICT DO NOTHING`,
    `INSERT INTO shop_listing_stock (listing_id, stock_type) SELECT ${fields([listing, item.stock])}
      WHERE EXISTS (${existing}) ON CONFLICT DO NOTHING`, ...photoStatements);
  }
  return [...load, ...publish, `DROP TABLE ${stage}`].join(';\n') + ';\n';
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, destination] = process.argv.slice(2);
  if (!destination || !['--preview-db', '--sql'].includes(mode)) throw new Error('Use --preview-db <directory> or --sql <file>.');
  const statements = await inventorySql();
  if (mode === '--sql') await writeFile(destination, statements, { flag: 'wx', mode: 0o600 });
  else {
    await mkdir(destination, { recursive: true, mode: 0o700 });
    const db = new DatabaseSync(join(destination, 'orders.sqlite'));
    try {
      db.exec('PRAGMA foreign_keys = ON');
      db.exec(await readFile(join(import.meta.dirname, 'schema.sql'), 'utf8'));
      db.exec('BEGIN IMMEDIATE');
      checkInventory(db.prepare('SELECT id, slug, name FROM shop_listings').all());
      db.exec(statements);
      db.exec('COMMIT');
    } finally {
      db.close();
    }
  }
}

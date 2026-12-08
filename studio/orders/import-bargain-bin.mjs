import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { imageType } from './references.js';

const folder = join(import.meta.dirname, '../content/bargain-bin');
const staging = 'tdh_bargain_bin_import';
const sqlValue = value => typeof value === 'number' ? String(value) : "'" + value.replaceAll("'", "''") + "'";
const columns = values => values.map(sqlValue).join(', ');
const stableId = (kind, number) => `ba26a100-de08-4000-800${kind}-${String(number).padStart(12, '0')}`;

async function importSql() {
  const inventory = JSON.parse(await readFile(join(folder, 'inventory.json'), 'utf8'));
  if (inventory.length !== 11 || inventory.some((item, index) => item.number !== index + 1) ||
      inventory.reduce((total, item) => total + item.priceMinor, 0) !== 40500) {
    throw new Error('Expected Bargain Bin items 1–11 with a total listed price of $405.');
  }
  const load = [`CREATE TABLE ${staging} (id TEXT PRIMARY KEY, bytes BLOB NOT NULL)`];
  const publish = [];
  // Old listing edits and sold statuses survive a repeat import.
  const created = Date.now();
  for (const item of inventory) {
    const number = String(item.number).padStart(2, '0');
    const id = stableId(1, item.number);
    const photoId = stableId(2, item.number);
    const expected = item.photo;
    if (!new RegExp(`^item-${number}\\.(?:jpeg|png)$`).test(expected.file) ||
        !Number.isSafeInteger(item.priceMinor) || item.priceMinor <= 0 ||
        !Number.isSafeInteger(expected.width) || !Number.isSafeInteger(expected.height)) {
      throw new Error(`Invalid inventory record for item #${item.number}.`);
    }
    const bytes = await readFile(join(folder, expected.file));
    const mime = imageType(bytes);
    const alt = `${item.name}, size ${item.size}. ${item.description}`;
    if (mime !== (expected.file.endsWith('.png') ? 'image/png' : 'image/jpeg') ||
        createHash('sha256').update(bytes).digest('hex') !== expected.sha256) {
      throw new Error(`Photo format or checksum differs for item #${item.number}.`);
    }
    const photo = { id: photoId, alt, width: expected.width, height: expected.height, mime };
    const slug = `bargain-bin-item-${number}`;
    const timestamp = created - item.number;
    load.push(`INSERT INTO ${staging} VALUES (${sqlValue(photoId)}, X'')`);
    // Keep each statement below D1's statement size limit while preserving the exact source bytes.
    for (let offset = 0; offset < bytes.length; offset += 32_000) {
      const chunk = bytes.subarray(offset, offset + 32_000).toString('hex');
      load.push(`UPDATE ${staging} SET bytes = CAST(bytes || X'${chunk}' AS BLOB) WHERE id = ${sqlValue(photoId)}`);
    }
    publish.push(`INSERT INTO shop_listings (id, slug, created_at, edit_key, updated_at, status, name, description,
      product, design, category, option_id, size, quantity, price, custom, photo_ids)
      SELECT ${columns([id, slug, timestamp, id, timestamp, 'available', item.name, item.description,
        item.product, 'standard', 'bargain-bin', '', item.size, 1, item.priceMinor, 0, JSON.stringify([photo])])}
      FROM ${staging} WHERE id = ${sqlValue(photoId)} AND length(bytes) = ${bytes.length}
      ON CONFLICT DO NOTHING`,
    `INSERT INTO shop_listing_photos (id, listing_id, alt, width, height, data, published)
      SELECT ${columns([photoId, id, alt, photo.width, photo.height])}, bytes, 1 FROM ${staging}
      WHERE id = ${sqlValue(photoId)} AND length(bytes) = ${bytes.length}
      AND EXISTS (SELECT 1 FROM shop_listings WHERE id = ${sqlValue(id)} AND slug = ${sqlValue(slug)} AND edit_key = id)
      ON CONFLICT DO NOTHING`);
  }
  return [...load, ...publish, `DROP TABLE ${staging}`].join(';\n') + ';\n';
}

const [mode, destination] = process.argv.slice(2);
if (!destination || !['--preview-db', '--sql'].includes(mode)) {
  throw new Error('Use --preview-db <local-only directory> or --sql <output file>.');
}
const sql = await importSql();
if (mode === '--sql') {
  await writeFile(resolve(destination), sql, { mode: 0o600, flag: 'wx' });
  console.log('Wrote the Bargain Bin SQL without connecting to a remote database.');
} else {
  const directory = resolve(destination);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(directory, 'orders.sqlite'));
  try {
    db.exec('PRAGMA foreign_keys = ON');
    db.exec(await readFile(join(import.meta.dirname, 'schema.sql'), 'utf8'));
    db.exec('BEGIN IMMEDIATE');
    db.exec(sql);
    db.exec('COMMIT');
  } finally {
    db.close();
  }
  console.log('Imported the 11 Bargain Bin listing records into the local preview database.');
}

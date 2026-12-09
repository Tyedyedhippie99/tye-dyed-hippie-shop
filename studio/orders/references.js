import { privateHeaders, requireInput } from './request.js';

const limit = 1_750_000;
const types = new Set(['image/jpeg', 'image/png', 'image/webp']);
const assetPath = /^\/assets\/(?:[a-z\d_-]+\/)*[a-z\d_-]+\.(?:webp|jpe?g|png)$/i;

export function imageType(bytes) {
  const begins = (...header) => header.every((byte, index) => bytes[index] === byte);
  if (begins(255, 216, 255)) return 'image/jpeg';
  if (begins(137, 80, 78, 71, 13, 10, 26, 10)) return 'image/png';
  if (begins(82, 73, 70, 70) && [87, 69, 66, 80].every((byte, index) => bytes[index + 8] === byte)) return 'image/webp';
  return null;
}

async function approvedImage(photo, env, external) {
  requireInput(assetPath.test(photo.src), 'The inspiration photo couldn’t be saved. Please refresh and try again.', 409);
  // Cloudflare's current compatibility settings reject the "error" mode. A manual redirect is rejected by the status check below.
  const request = new Request(new URL(photo.src, env.SITE_ORIGIN), { redirect: 'manual', signal: AbortSignal.timeout(6500) });
  const response = external ? await fetch(request) : await env.ASSETS.fetch(request);
  requireInput(response.ok && Number(response.headers.get('Content-Length')) <= limit,
    'The inspiration photo couldn’t be saved. Please refresh and try again.', 409);
  return response.arrayBuffer();
}

export async function referenceStatements(env, orderId, photo, existingData, external = false) {
  if (!photo) return [];
  const db = env.ORDERS_DB;
  const data = existingData ? new Uint8Array(existingData).buffer : await approvedImage(photo, env, external);
  const mime = imageType(new Uint8Array(data));
  requireInput(data.byteLength <= limit && types.has(mime), 'The inspiration photo couldn’t be saved. Please try another photo.', 409);
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return [
    db.prepare(`INSERT INTO design_reference_images (hash, mime, data)
      SELECT ?, ?, ? FROM orders WHERE id = ? ON CONFLICT DO NOTHING`).bind(hash, mime, data, orderId),
    db.prepare(`INSERT INTO order_design_references (order_id, token, image_hash)
      SELECT id, ?, ? FROM orders WHERE id = ? ON CONFLICT (order_id) DO NOTHING`)
      .bind(crypto.randomUUID(), hash, orderId),
  ];
}

export const referenceUrl = token => `/api/design-reference/${token}`;

export async function referenceImage(db, token, method) {
  const image = await db.prepare(`SELECT mime, data FROM design_reference_images
    JOIN order_design_references ON image_hash = hash WHERE token = ?`).bind(token).first();
  requireInput(image, 'Photograph not found.', 404);
  return new Response(method === 'HEAD' ? null : new Uint8Array(image.data), { headers: {
    ...privateHeaders, 'Content-Type': image.mime, 'Content-Security-Policy': "default-src 'none'; sandbox",
  } });
}

export async function preserveLegacyReferences(env, external = false) {
  const db = env.ORDERS_DB;
  const { results } = await db.prepare(`SELECT orders.id, orders.details FROM orders
    LEFT JOIN order_design_references ON order_design_references.order_id = orders.id
    LEFT JOIN reference_backfill_attempts ON reference_backfill_attempts.order_id = orders.id
    WHERE order_design_references.order_id IS NULL AND json_type(orders.details, '$.photo') = 'object'
      AND COALESCE(reference_backfill_attempts.next_at, 0) <= ? LIMIT 12`).bind(Date.now()).all();
  await Promise.allSettled(results.map(async ({ id, details }) => {
    try {
      await db.batch(await referenceStatements(env, id, JSON.parse(details).photo, null, external));
    } catch {
      await db.prepare(`INSERT INTO reference_backfill_attempts (order_id, next_at) VALUES (?, ?)
        ON CONFLICT (order_id) DO UPDATE SET next_at = excluded.next_at`).bind(id, Date.now() + 86_400_000).run();
    }
  }));
}

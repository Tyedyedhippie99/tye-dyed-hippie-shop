import { json, limitedRequest, requireInput } from './request.js';

const channels = ['direct', 'fb', 'ig', 'tt', 'messenger', 'sms', 'email', 'referral'];
const shareChannels = ['native', 'link', 'caption', 'photo', 'save', 'fb', 'ig', 'tt', 'messenger', 'sms', 'email'];

export const orderChannel = raw => channels.includes(raw) ? raw : 'direct';

export async function recordReferral(request, env) {
  requireInput(env.ORDERS_DB && request.method === 'POST', 'Method not allowed.', 405);
  const input = await (await limitedRequest(request, 1024)).json().catch(() => null);
  const { id, event, channel } = input || {};
  requireInput(typeof id === 'string' && /^[a-z0-9-]+:[a-z0-9-]+$/.test(id) && id.length <= 120 &&
    (event === 'visit' ? channels.includes(channel) : event === 'share' && shareChannels.includes(channel)), 'Invalid referral event.');
  const registered = id.startsWith('piece:')
    ? await env.ORDERS_DB.prepare("SELECT id FROM shop_listings WHERE slug = ? AND status <> 'draft'").bind(id.slice(6)).first()
    : env.ORDER_CATALOG.shares?.some(item => item.id === id);
  if (!registered) return json({ ok: true });
  await env.ORDERS_DB.prepare(`INSERT INTO shop_referral_counts (day, listing_id, channel, visits, shares) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (day, listing_id, channel) DO UPDATE SET visits = visits + excluded.visits, shares = shares + excluded.shares`)
    .bind(new Date().toISOString().slice(0, 10), id, channel, Number(event === 'visit'), Number(event === 'share')).run();
  return json({ ok: true }, 202);
}

export async function referralReport(env) {
  const db = env.ORDERS_DB;
  requireInput(db, 'Order storage isn’t available.', 503);
  const since = Date.now() - 30 * 86_400_000;
  const [traffic, orders, dynamic] = await Promise.all([
    db.prepare(`SELECT listing_id AS id, channel, SUM(visits) AS visits, SUM(shares) AS shares
      FROM shop_referral_counts WHERE day >= ? GROUP BY listing_id, channel ORDER BY SUM(visits) + SUM(shares) DESC LIMIT 300`)
      .bind(new Date(since).toISOString().slice(0, 10)).all(),
    db.prepare(`WITH attributed AS (
      SELECT id, json_extract(details, '$.attribution.listing') AS listing,
        json_extract(details, '$.attribution.channel') AS channel,
        (COALESCE(json_extract(management, '$.outcome'), status) = 'Completed') AS complete
      FROM orders WHERE created_at >= ? AND json_extract(details, '$.attribution.listing') IS NOT NULL
    ) SELECT listing AS id, channel, COUNT(*) AS inquiries, SUM(complete) AS completed,
      SUM(CASE WHEN complete THEN COALESCE((SELECT SUM(amount) FROM payments WHERE order_id = attributed.id
        AND confirmed_at IS NOT NULL),0) ELSE 0 END) AS confirmedCents
      FROM attributed GROUP BY listing, channel ORDER BY COUNT(*) DESC LIMIT 300`).bind(since).all(),
    db.prepare('SELECT slug, name FROM shop_listings').all(),
  ]);
  const titles = new Map([...(env.ORDER_CATALOG.shares || []).map(item => [item.id, item.name]),
    ...dynamic.results.map(item => ['piece:' + item.slug, item.name])]);
  const rows = new Map();
  for (const data of [...traffic.results, ...orders.results]) {
    const key = data.id + '/' + data.channel;
    const item = rows.get(key) || { visits: 0, shares: 0, inquiries: 0, completed: 0, confirmedCents: 0 };
    rows.set(key, { ...item, ...data, title: titles.get(data.id) || data.id });
  }
  return json({ items: [...rows.values()].sort((a, b) => b.completed - a.completed || b.inquiries - a.inquiries || b.visits - a.visits) });
}

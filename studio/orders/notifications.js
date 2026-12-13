import { referenceUrl } from './references.js';

const markup = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export const maxAttempts = 5;
const retryDelays = [60_000, 300_000, 900_000, 3_600_000, 7_200_000];

function signedUpEmail(order, kind, env) {
  const customer = JSON.parse(order.customer);
  const details = JSON.parse(order.details);
  const owner = kind === 'owner';
  const ready = details.originalListing?.intent === 'ready';
  const subject = owner ? `New ${ready ? 'in-stock order' : 'custom creation'} request ${order.id}` : `We received your TYE DYE request ${order.id}`;
  const requester = [
    `Name: ${customer.name}`, `Email: ${customer.email}`, `Phone: ${customer.phone}`,
    `Preferred contact: ${customer.contact}`,
  ];
  const estimate = details.pricing;
  const dollars = amount => '$' + (amount / 100).toFixed(2);
  const savedImage = order.reference_token && new URL(referenceUrl(order.reference_token), env.SITE_ORIGIN).href;
  const artwork = details.photo ? [details.photo.pair, details.photo.title || details.photo.alt,
    'Photo ID ' + details.photo.id, savedImage || new URL(details.photo.src, env.SITE_ORIGIN)].filter(Boolean).join('\n') : 'No photograph selected';
  const artworkDetails = ready ? [`Item photo: ${artwork}`] : details.surprise
    ? [`Surprise Me: ${details.designName}`] : [`Signature design: ${details.designName}`, `Inspiration: ${artwork}`];
  const response = [
    `Request: ${order.id}`, ...artworkDetails,
    ...(details.originalListing ? [`Original listing: ${details.originalListing.name}`, `Listing ID: ${details.originalListing.id}`] : []),
    `Product: ${details.product}`,
    ...(details.collectionName ? [`Collection: ${details.collectionName}`] : []),
    `Size: ${details.size}`,
    ...(details.additionalSizes?.length ? [`Additional requested sizes: ${details.additionalSizes.join(', ')}`] : []),
    ...(details.waist ? [`Waist: ${details.waist} in`] : []),
    ...(details.inseam ? [`Inseam: ${details.inseam} in`] : []),
    `Quantity: ${details.quantity}${estimate ? ' ' + estimate.unit + (details.quantity === 1 ? '' : 's') : ''}`,
    ...(estimate?.subtotal != null ? [`${ready ? 'Product' : 'Estimated product'} subtotal: ${dollars(estimate.subtotal)} before shipping and any tax`] : []),
    ...(details.destination ? [`Shipping destination: ${details.destination}`] : []),
    ...(ready ? (details.special ? [`Order notes: ${details.special}`] : []) : [
      ...(!details.surprise ? [`Colors: ${details.colors || 'No preference'}`] : []),
      ...(details.placement ? [`Color placement: ${details.placement}`] : []),
      `${details.surprise ? 'Order notes' : 'Special requests'}: ${details.special || 'None'}`, `Desired date: ${details.desiredDate || 'Flexible'}`, `Preferred payment: ${details.payment}`,
    ]),
    `Fulfillment: ${details.fulfillment}`,
  ];
  const opening = ready ? 'Thanks for requesting this piece. I’ll confirm availability, shipping or pickup, applicable taxes, and payment arrangements.'
    : details.surprise ? 'Thanks for trusting me with a surprise! I’ll confirm the details and show you your finished artwork before you pay.'
      : 'Thanks for telling me what you’d like me to make! I’ll get in touch so we can talk about the design, the price and when it might be ready.';
  const text = owner
    ? [...requester, '', ...response, '', `Review the request and private reference photos: ${new URL('/owner/', env.SITE_ORIGIN)}?request=${order.id}`].join('\n')
    : [`Hi ${customer.name},`, '', opening, '', ...response,
       '', 'Keep this request number for your records.', ...(ready ? ['No payment is due now.'] : ['No upfront payments or deposits are accepted.',
         'I’ll send you photos of your finished piece for your approval. Full payment is due after you approve the photos and before shipping.']), '',
       'Peace and love,', 'Andrew'].join('\n');
  const html = savedImage ? `<p><strong>Original artwork reference</strong></p>
    <p><a href="${markup(savedImage)}"><img src="${markup(savedImage)}" width="320" style="max-width:100%;height:auto" alt="${markup(details.photo.alt || 'Original design photograph')}"></a></p>
    <p><a href="${markup(savedImage)}">Open the saved reference photo</a></p>
    <div style="white-space:pre-wrap">${markup(text)}</div>` : undefined;
  return { from: env.EMAIL_FROM, to: [owner ? env.EMAIL_OWNER_TO : customer.email],
    reply_to: owner ? customer.email : env.EMAIL_OWNER_TO, subject, text, ...(html ? { html } : {}) };
}

export async function providerSend(message, key, env, fetcher = fetch) {
  const response = await fetcher('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(message),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('The email provider did not accept the message.');
  const { id } = await response.json();
  if (!id) throw new Error('The email provider did not return a message ID.');
  return id;
}

export async function deliverDue(env, { orderId, send = providerSend } = {}) {
  const db = env.ORDERS_DB;
  const now = Date.now();
  // Lease before sending so repeated submits and the retry worker do not send concurrently.
  const { results } = await db.prepare(`SELECT order_id, kind FROM order_email WHERE sent_at IS NULL
    AND due_at <= ? AND attempt < ? ${orderId ? 'AND order_id = ?' : ''} ORDER BY due_at LIMIT 10`)
    .bind(now, maxAttempts, ...(orderId ? [orderId] : [])).all();
  await Promise.all(results.map(async ({ order_id: id, kind }) => {
    const lease = crypto.randomUUID();
    const job = await db.prepare(`UPDATE order_email SET attempt = attempt + 1, due_at = ?, lease = ?
      WHERE order_id = ? AND kind = ? AND sent_at IS NULL AND due_at <= ? AND attempt < ? RETURNING attempt`)
      .bind(now + 60_000, lease, id, kind, now, maxAttempts).first();
    if (!job) return;
    try {
      const order = await db.prepare(`SELECT *, (SELECT token FROM order_design_references WHERE order_id = orders.id) AS reference_token
        FROM orders WHERE id = ?`).bind(id).first();
      const providerId = await send(signedUpEmail(order, kind, env), `custom-request/${id}/${kind}`, env);
      await db.prepare('UPDATE order_email SET sent_at = ?, provider_id = ?, lease = NULL WHERE order_id = ? AND kind = ? AND lease = ?')
        .bind(Date.now(), providerId, id, kind, lease).run();
    } catch {
      await db.prepare('UPDATE order_email SET due_at = ?, lease = NULL WHERE order_id = ? AND kind = ? AND lease = ?')
        .bind(Date.now() + retryDelays[job.attempt - 1], id, kind, lease).run();
    }
  }));
}

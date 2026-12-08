const list = document.querySelector('#owner-orders');
const panel = document.querySelector('#owner-detail');
const statusLine = document.querySelector('#owner-status');
const escape = input => String(input ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const money = cents => cents == null ? 'Quote pending' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const date = value => new Date(value).toLocaleString();
const methodOptions = (methods, chosen) => methods.map(method =>
  `<option${method === chosen ? ' selected' : ''}>${escape(method)}</option>`).join('');
const inStock = details => details.originalListing?.intent === 'ready';

async function api(path, data) {
  const options = data === undefined ? {} : { method: 'POST' };
  if (data instanceof FormData) options.body = data;
  else if (data !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }
  const response = await fetch(path, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'The request failed. Try again.');
  return result;
}

let productionView = new URLSearchParams(location.search).get('view') === 'production';

async function loadList(offset = 0) {
  const result = await api(`/api/owner/orders?offset=${offset}${productionView ? '&view=production' : ''}`);
  statusLine.textContent = result.demo ? 'Private test preview. Email is captured locally.' : '';
  list.innerHTML = `<div class="owner-paging"><button class="button ${productionView ? 'secondary' : ''}" type="button" data-order-view="all"
    aria-pressed="${!productionView}">All Requests</button><button class="button ${productionView ? '' : 'secondary'}" type="button" data-order-view="production"
    aria-pressed="${productionView}">Production Queue</button></div>
    ${result.orders.length ? `<ul class="owner-request-list">${result.orders.map(order =>
      `<li><a class="order-with-reference" href="?request=${encodeURIComponent(order.id)}${productionView ? '&view=production' : ''}">
        ${order.reference ? `<img src="${escape(order.reference)}" alt="${escape(order.alt)}" loading="lazy">` : ''}
        <div><strong>${escape(order.design || order.name)}</strong><span>${escape(order.id)} · ${escape(order.name)}</span>
        <span>${escape([order.production, order.size, order.quantity ? 'Qty ' + order.quantity : ''].filter(Boolean).join(' · '))}</span>
        ${order.colors ? `<span>Colors: ${escape(order.colors)}</span>` : ''}
        ${order.placement ? `<span>Color placement: ${escape(order.placement)}</span>` : ''}
        ${order.instructions ? `<span>Instructions: ${escape(order.instructions)}</span>` : ''}
        <span>${escape(order.status)}</span></div></a></li>`).join('')}</ul>`
    : `<p>${productionView ? 'No confirmed orders in production.' : 'No order requests yet.'}</p>`}
    <div class="owner-paging">
      ${offset > 0 ? `<button class="button secondary" data-offset="${Math.max(offset - 25, 0)}">Previous requests</button>` : ''}
      ${result.next === null ? '' : `<button class="button secondary" data-offset="${result.next}">Next requests</button>`}</div>`;
  for (const button of list.querySelectorAll('[data-order-view]')) button.addEventListener('click', () => {
    productionView = button.dataset.orderView === 'production';
    loadList().catch(showError);
  });
  for (const button of list.querySelectorAll('[data-offset]')) {
    button.addEventListener('click', () => loadList(Number(button.dataset.offset)).catch(showError));
  }
}

function fields(details) {
  const estimate = details.pricing;
  if (inStock(details)) {
    const rows = [['Product', details.product], ['Listing ID', details.originalListing.id], ['Size', details.size],
      ['Quantity', details.quantity], ['Product subtotal', money(estimate?.subtotal)], ['Fulfillment', details.fulfillment],
      ...(details.destination ? [['Shipping destination', details.destination]] : []), ...(details.special ? [['Order notes', details.special]] : [])];
    return summary(rows);
  }
  const pricing = estimate ? [
    ['Product subtotal before upgrades', estimate.base == null ? 'Personal quote' : money(estimate.base)],
    ...(estimate.designUpgrade ? [['Design upgrade', money(estimate.designUpgrade)]] : []),
    ...(estimate.sizeSurcharge ? [['Size surcharge', money(estimate.sizeSurcharge)]] : []),
    ...(estimate.extras ? [['Pillowcase pairs', money(estimate.extras)]] : []),
    ...(estimate.subtotal == null ? [] : [['Estimated product subtotal', money(estimate.subtotal)]]),
  ] : [];
  const rows = [
    ...(details.originalListing ? [['Original listing', details.originalListing.name], ['Listing ID', details.originalListing.id],
      ['Original design', details.originalListing.designName]] : []),
    ...(details.photo ? [['Reference photo ID', details.photo.id]] : []),
    ['Signature design', details.designName], ['Garment or product', details.product],
    ...(details.collectionName ? [['Collection', details.collectionName]] : []),
    ['Size', details.size],
    ...(details.additionalSizes?.length ? [['Additional sizes', details.additionalSizes.join(', ')]] : []),
    ...(details.waist ? [['Waist', `${details.waist} in`]] : []),
    ...(details.inseam ? [['Inseam', `${details.inseam} in`]] : []),
    ['Quantity', estimate ? `${details.quantity} ${estimate.unit}${details.quantity === 1 ? '' : 's'}` : details.quantity], ...pricing, ['Preferred colors', details.colors],
    ['Color placement', details.placement], ['Special requests', details.special], ['Desired date', details.desiredDate],
    ['Fulfillment', details.fulfillment], ...(details.destination ? [['Shipping destination', details.destination]] : []), ['Preferred payment', details.payment],
  ];
  return summary(rows);
}

const summary = rows => `<dl class="order-summary">${rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${escape(value || '—')}</dd></div>`).join('')}</dl>`;

function priceField(name, label, value) {
  return `<label>${label} (USD) <input type="number" name="${name}" min="0" max="1000000" step="0.01" inputmode="decimal" value="${value == null ? '' : (value / 100).toFixed(2)}"></label>`;
}

function quoteForm(order, productionStages, methods) {
  const management = order.management;
  const ready = inStock(order.details);
  return `<form class="custom-form" id="owner-quote">
    <div class="form-row">${ready ? '' : `<label>Production stage <select name="productionStatus">${methodOptions(productionStages, management.productionStatus)}</select></label>`}
    <label>Agreed payment method <select name="agreedPayment"><option value="">Not selected</option>${methodOptions(methods, management.agreedPayment)}</select></label>
    ${priceField('artwork', ready ? 'Agreed product price' : 'Agreed artwork price', management.artwork ?? (ready ? order.details.pricing?.subtotal : null))}
    ${priceField('tax', 'Applicable tax', management.tax)}
    ${priceField('shipping', 'Shipping charge', management.shipping)}</div>
    <p>Agreed total including shipping and tax ${order.balance.total == null ? 'awaiting quote' : money(order.balance.total)}</p>
    <label>${ready ? 'Private notes' : 'Production notes'} <textarea name="notes" rows="4" maxlength="4000">${escape(management.notes)}</textarea></label>
    <button class="button" type="submit">${ready ? 'Save quote' : 'Save quote and production'}</button>
  </form>`;
}

function stockSection(order) {
  const confirmed = Boolean(order.management.stockConfirmation);
  const closed = order.management.outcome !== 'Open';
  return `<section class="owner-block" aria-labelledby="stock-heading"><h3 id="stock-heading">In-stock order</h3>
    ${confirmed ? '<p>Order confirmed. The requested quantity was deducted from available stock.</p>' : closed ? '<p>This request is closed.</p>'
      : '<p>Confirm after agreeing on availability, the total and delivery with the customer. Confirmation deducts the requested quantity from stock.</p><button class="button" id="confirm-order-stock" type="button">Confirm order and update stock</button>'}
    <p><a class="text-link" href="/owner/listings/">Manage listing inventory</a></p>
    ${confirmed && order.management.outcome === 'Cancelled' ? '<p>If the item is available again, return it to stock in Listings.</p>' : ''}
  </section>`;
}

function artworkSection(order, approvalStages, base) {
  const canReview = order.artwork.length && order.management.productionStatus === 'Artwork Finished';
  const approvalOptions = approvalStages.map((stage, index) => `<option${stage === order.management.approvalStatus ? ' selected'
    : index > 0 && !canReview ? ' disabled' : ''}>${escape(stage)}</option>`).join('');
  return `<section class="owner-block" aria-labelledby="artwork-heading"><h3 id="artwork-heading">Finished Artwork & Customer Approval</h3>
    ${order.artwork.length ? `<div class="owner-references">${order.artwork.map((photo, index) => {
      const href = base + '/artwork-photos/' + encodeURIComponent(photo.id);
      return `<figure><a href="${href}"><img loading="lazy" src="${href}" alt="Completed artwork photograph ${index + 1}"></a>
        <figcaption><a class="text-link" href="${href}" download>Save photo ${index + 1}</a></figcaption></figure>`;
    }).join('')}</div>` : '<p>No completed artwork photos have been uploaded.</p>'}
    <form class="custom-form" id="owner-artwork" enctype="multipart/form-data">
      <label>Completed artwork photographs <input name="artwork" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" multiple required aria-describedby="owner-photo-help"></label>
      <p class="form-help" id="owner-photo-help">Choose up to three photos at a time. Larger compatible photos are resized for upload.</p>
      <button class="button secondary" type="submit">Upload finished photos</button>
    </form>
    <p class="form-help">${canReview ? 'Share the finished photos with the customer by email or text, then record the approval here.'
      : 'Mark the artwork finished and upload a photo to unlock customer approval.'}</p>
    <form class="custom-form" id="owner-approval">
      <label>Customer photo approval <select name="approvalStatus">${approvalOptions}</select></label>
      ${order.management.approvedAt ? `<p>Approval recorded ${date(order.management.approvedAt)}</p>` : ''}
      <button class="button secondary" type="submit">Save photo approval</button>
    </form>
  </section>`;
}

async function prepareArtworkPhoto(file) {
  const limit = 1_500_000;
  if (file.size <= limit && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file;

  let image;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error('This photo could not be opened on this device. Save it as JPEG and try again.');
  }
  try {
    const canvas = document.createElement('canvas');
    for (const [maxEdge, quality] of [[1700, .86], [1250, .8]]) {
      const factor = Math.min(1, maxEdge / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * factor));
      canvas.height = Math.max(1, Math.round(image.height * factor));
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (blob?.size <= limit) return new File([blob], 'finished-artwork.jpg', { type: blob.type });
    }
    throw new Error('This photo is too large. Choose a smaller copy and try again.');
  } finally {
    image.close();
  }
}

function paySection(order, methods, instructions) {
  const defaultMethod = order.management.agreedPayment || order.details.payment;
  const approved = order.paymentAllowed;
  const approvalHint = inStock(order.details) ? 'Confirm the in-stock order before requesting or recording payment.'
    : 'Record the customer’s approval of the finished photos before requesting or recording payment. No upfront payments or deposits.';
  return `<section class="owner-block" aria-labelledby="payments-heading"><h3 id="payments-heading">Payments</h3>
    <p><strong>${escape(order.balance.state)}</strong> · Quote total: ${money(order.balance.total)} · Confirmed: ${money(order.balance.paid)}</p>
    ${approved ? '' : `<p>${approvalHint}</p>`}
    ${approved && !order.management.paymentRequested && !order.balance.full ? '<button class="button secondary" id="payment-requested">Mark awaiting payment</button>' : ''}
    ${order.balance.pending ? '<p>One or more recorded payments are awaiting confirmation.</p>' : ''}
    ${order.payments.length ? `<ul class="owner-payment-list">${order.payments.map(payment =>
      `<li><span>${escape(payment.method)} · ${money(payment.amount)} · ${payment.confirmed_at ? 'Confirmed' : 'Pending confirmation'}</span>
       ${payment.confirmed_at || !approved ? '' : `<button class="button secondary" data-confirm="${escape(payment.id)}" aria-label="Confirm receipt of ${money(payment.amount)} by ${escape(payment.method)}">Confirm receipt</button>`}</li>`).join('')}</ul>` : ''}
    ${approved ? `<form class="custom-form" id="owner-payment"><div class="form-row">
      <label>Payment method <select name="method">${methodOptions(methods, defaultMethod)}</select></label>
      <label>Payment amount (USD) <input type="number" name="amount" min="0.01" max="1000000" step="0.01" inputmode="decimal" required></label>
    </div><button class="button secondary" type="submit">Record payment</button></form>
    <details class="payment-details"><summary>Verified payment instructions</summary>
      ${Object.entries(instructions).length ? `<dl class="order-summary">${Object.entries(instructions).map(([method, text]) =>
        `<div><dt>${escape(method)}</dt><dd>${escape(text)}</dd></div>`).join('')}</dl>`
        : '<p>No verified business payment details have been configured.</p>'}</details>` : ''}
  </section>`;
}

function shippingSection(order, shippingStages, outcomes) {
  const management = order.management;
  const canShip = order.balance.full && order.paymentAllowed;
  const shippingHint = inStock(order.details) ? 'Confirm the in-stock order and full payment to unlock Ready to Ship and Shipped.'
    : 'Record customer photo approval and confirm full payment to unlock Ready to Ship and Shipped.';
  const options = shippingStages.map((stage, index) => `<option${stage === management.shippingStatus ? ' selected'
    : index > 0 && !canShip ? ' disabled' : ''}>${escape(stage)}</option>`).join('');
  return `<section class="owner-block" aria-labelledby="shipping-heading"><h3 id="shipping-heading">Shipping & Completion</h3>
    ${canShip ? '' : `<p>${shippingHint}</p>`}
    <form class="custom-form" id="owner-shipping"><div class="form-row">
      <label>Shipping stage <select name="shippingStatus">${options}</select></label>
      <label>Order outcome <select name="outcome">${methodOptions(outcomes, management.outcome)}</select></label>
      <label>Carrier <input name="carrier" value="${escape(management.carrier)}" maxlength="100"></label>
      <label>Tracking number <input name="tracking" value="${escape(management.tracking)}" maxlength="120"></label>
    </div><button class="button" type="submit">Save shipping and completion</button></form>
  </section>`;
}

function showError(error) {
  statusLine.textContent = error.message;
}

async function showOrder(id, notice = '') {
  const base = `/api/owner/orders/${encodeURIComponent(id)}`;
  const { order, productionStages, approvalStages, shippingStages, outcomes, methods, paymentDetails, demo } = await api(base);
  const { customer, details } = order;
  const ready = inStock(details);
  const tel = customer.phone.replace(/[^\d+]/g, '');
  const picture = details.photo ? `<figure class="selected-inspiration"><img src="${escape(order.reference || details.photo.src)}"
    alt="${escape(details.photo.alt)}"><figcaption>Original reference · ${escape([details.photo.pair, details.photo.title || details.photo.alt, details.photo.id].filter(Boolean).join(' · '))}</figcaption></figure>` : '';
  panel.innerHTML = `<section class="production-sheet"><h1>Production Sheet · ${escape(order.id)}</h1>
    <p>${escape(order.status)}</p>${picture}${fields(details)}</section>
    <h2>${escape(order.id)}</h2><button class="button secondary" id="print-production" type="button">Print Production Sheet</button><p class="order-timestamp">Received ${date(order.createdAt)}</p>
    <p class="order-stage"><strong>Current stage</strong> · ${escape(order.status)}</p>
    <section class="owner-block" aria-labelledby="customer-heading"><h3 id="customer-heading">${escape(customer.name)}</h3>
      <p>Preferred contact: ${escape(customer.contact)}</p>
      <div class="owner-contact"><a class="text-link" href="mailto:${encodeURIComponent(customer.email)}?subject=${encodeURIComponent('Your TYE DYE request ' + id)}">Email ${escape(customer.email)}</a>
        <a class="text-link" href="tel:${escape(tel)}">Call ${escape(customer.phone)}</a>
        <a class="text-link" href="sms:${escape(tel)}">Send a text</a></div>
      ${fields(details)}
      ${picture}
      ${order.attachments.length ? `<h4>Reference photographs</h4><div class="owner-references">${order.attachments.map((photo, index) =>
        `<a href="${base}/photos/${encodeURIComponent(photo.id)}"><img loading="lazy" src="${base}/photos/${encodeURIComponent(photo.id)}" alt="Customer reference photograph ${index + 1}"></a>`).join('')}</div>` : ''}
      <h4>Email notifications</h4><ul>${order.emails.map(email => {
        const delivery = email.sent_at ? (demo ? 'Captured in preview' : 'Accepted for delivery') : email.attempt >= 5 ? 'Needs attention' : 'Queued';
        return `<li>${email.kind === 'owner' ? 'Owner' : 'Customer'}: ${delivery}${email.attempt ? ` · ${email.attempt} attempt(s)` : ''}</li>`;
      }).join('')}</ul>
      ${order.emails.some(email => !email.sent_at && email.attempt >= 5) ? '<button class="button secondary" id="retry-order-email">Retry unsent email</button>' : ''}
    </section>
    <section class="owner-block" aria-labelledby="quote-heading"><h3 id="quote-heading">${ready ? 'Quote' : 'Quote & Production'}</h3>${quoteForm(order, productionStages, methods)}</section>
    ${ready ? stockSection(order) : artworkSection(order, approvalStages, base)}
    ${paySection(order, methods, paymentDetails)}
    ${shippingSection(order, shippingStages, outcomes)}`;
  panel.hidden = false;
  panel.querySelector('#print-production').addEventListener('click', () => window.print());
  if (notice) statusLine.textContent = notice;

  function bindAction(element, eventName, send, message) {
    element.addEventListener(eventName, async event => {
      event.preventDefault();
      const button = event.submitter || (element.tagName === 'BUTTON' ? element : null);
      if (button) button.disabled = true;
      try {
        await send();
        await loadList();
        await showOrder(id, message);
      } catch (error) {
        showError(error);
      } finally {
        if (button) button.disabled = false;
      }
    });
  }

  const quote = panel.querySelector('#owner-quote');
  bindAction(quote, 'submit', () => {
    const data = Object.fromEntries(new FormData(quote));
    return api(base, { ...data, version: order.version, artwork: data.artwork ? Math.round(Number(data.artwork) * 100) : null,
      tax: Math.round(Number(data.tax) * 100), shipping: Math.round(Number(data.shipping) * 100) });
  }, ready ? 'Quote saved.' : 'Quote and production saved.');

  const confirmStock = panel.querySelector('#confirm-order-stock');
  if (confirmStock) bindAction(confirmStock, 'click', () => api(base + '/confirm-stock', { version: order.version }),
    'Order confirmed and available stock updated.');

  for (const [selector, message] of [
    ['#owner-approval', 'Customer photo approval saved.'], ['#owner-shipping', 'Shipping and completion saved.'],
  ]) {
    const form = panel.querySelector(selector);
    if (form) bindAction(form, 'submit', () => api(base, { ...Object.fromEntries(new FormData(form)), version: order.version }), message);
  }

  const artwork = panel.querySelector('#owner-artwork');
  const uploadKey = crypto.randomUUID();
  if (artwork) bindAction(artwork, 'submit', async () => {
    const photos = artwork.elements.artwork.files;
    if (photos.length > 3) throw new Error('Upload up to three photos at a time.');
    const data = new FormData();
    for (const photo of photos) data.append('artwork', await prepareArtworkPhoto(photo));
    data.set('uploadKey', uploadKey);
    return api(base + '/artwork-photos', data);
  }, 'Finished artwork photos uploaded.');

  const paymentRequested = panel.querySelector('#payment-requested');
  if (paymentRequested) bindAction(paymentRequested, 'click', () => api(base, {
    version: order.version, paymentRequested: true,
  }), 'Payment request recorded.');

  const payment = panel.querySelector('#owner-payment');
  const paymentKey = crypto.randomUUID();
  if (payment) bindAction(payment, 'submit', () => api(base + '/payments', {
    method: payment.elements.method.value, amount: Math.round(Number(payment.elements.amount.value) * 100), paymentKey,
  }), 'Payment recorded. Confirm receipt when the funds arrive.');

  for (const button of panel.querySelectorAll('[data-confirm]')) {
    bindAction(button, 'click', () => api(`${base}/payments/${encodeURIComponent(button.dataset.confirm)}/confirm`, {}), 'Payment receipt confirmed.');
  }
  const retry = panel.querySelector('#retry-order-email');
  if (retry) bindAction(retry, 'click', () => api(base + '/retry-email', {}), 'Email retry queued.');
}

loadList().then(() => {
  const id = new URLSearchParams(location.search).get('request');
  if (id) return showOrder(id);
}).catch(showError);

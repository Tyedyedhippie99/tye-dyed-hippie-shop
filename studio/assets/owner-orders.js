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

async function api(path, data) {
  const response = await fetch(path, data === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'The request failed. Try again.');
  return result;
}

async function loadList(offset = 0) {
  const result = await api(`/api/owner/orders?offset=${offset}`);
  statusLine.textContent = result.demo ? 'Private test preview. Email is captured locally.' : '';
  list.innerHTML = `${result.orders.length ? `<ul class="owner-request-list">${result.orders.map(order =>
    `<li><a href="?request=${encodeURIComponent(order.id)}"><strong>${escape(order.name)}</strong>
      <span>${escape(order.id)} · ${escape(order.design)}</span><span>${escape(order.status)}</span></a></li>`).join('')}</ul>`
    : '<p>No custom requests yet.</p>'}
    <div class="owner-paging">
      ${offset > 0 ? `<button class="button secondary" data-offset="${Math.max(offset - 25, 0)}">Previous requests</button>` : ''}
      ${result.next === null ? '' : `<button class="button secondary" data-offset="${result.next}">Next requests</button>`}</div>`;
  for (const button of list.querySelectorAll('[data-offset]')) {
    button.addEventListener('click', () => loadList(Number(button.dataset.offset)).catch(showError));
  }
}

function fields(details) {
  const rows = [
    ['Signature design', details.designName], ['Garment or product', details.product],
    ...(details.collectionName ? [['Collection', details.collectionName]] : []),
    ['Size', details.size],
    ...(details.waist ? [['Waist', `${details.waist} in`]] : []),
    ...(details.inseam ? [['Inseam', `${details.inseam} in`]] : []),
    ['Quantity', details.quantity], ['Preferred colors', details.colors],
    ['Special requests', details.special], ['Desired date', details.desiredDate],
    ['Fulfillment', details.fulfillment], ['Preferred payment', details.payment],
  ];
  return `<dl class="order-summary">${rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${escape(value || '—')}</dd></div>`).join('')}</dl>`;
}

function priceField(name, label, value) {
  return `<label>${label} (USD) <input type="number" name="${name}" min="0" max="1000000" step="0.01" inputmode="decimal" value="${value == null ? '' : (value / 100).toFixed(2)}"></label>`;
}

function quoteForm(order, statuses, methods) {
  const management = order.management;
  return `<form class="custom-form" id="owner-quote">
    <div class="form-row"><label>Order status <select name="status">${methodOptions(statuses, management.status)}</select></label>
    <label>Agreed payment method <select name="agreedPayment"><option value="">Not selected</option>${methodOptions(methods, management.agreedPayment)}</select></label>
    ${priceField('artwork', 'Agreed artwork price', management.artwork)}
    ${priceField('tax', 'Applicable tax', management.tax)}
    ${priceField('shipping', 'Shipping charge', management.shipping)}
    <label>Carrier <input name="carrier" value="${escape(management.carrier)}" maxlength="100"></label>
    <label>Tracking number <input name="tracking" value="${escape(management.tracking)}" maxlength="120"></label></div>
    <label>Production notes <textarea name="notes" rows="4" maxlength="4000">${escape(management.notes)}</textarea></label>
    <button class="button" type="submit">Save order changes</button>
  </form>`;
}

function paySection(order, methods, instructions) {
  const defaultMethod = order.management.agreedPayment || order.details.payment;
  return `<section class="owner-block" aria-labelledby="payments-heading"><h3 id="payments-heading">Payments</h3>
    <p><strong>${escape(order.balance.state)}</strong> · Quote total: ${money(order.balance.total)} · Confirmed: ${money(order.balance.paid)}</p>
    ${order.balance.pending ? '<p>One or more recorded payments are awaiting confirmation.</p>' : ''}
    ${order.payments.length ? `<ul class="owner-payment-list">${order.payments.map(payment =>
      `<li><span>${escape(payment.method)} · ${money(payment.amount)} · ${payment.confirmed_at ? 'Confirmed' : 'Pending confirmation'}</span>
       ${payment.confirmed_at ? '' : `<button class="button secondary" data-confirm="${escape(payment.id)}" aria-label="Confirm receipt of ${money(payment.amount)} by ${escape(payment.method)}">Confirm receipt</button>`}</li>`).join('')}</ul>` : ''}
    <form class="custom-form" id="owner-payment"><div class="form-row">
      <label>Payment method <select name="method">${methodOptions(methods, defaultMethod)}</select></label>
      <label>Payment amount (USD) <input type="number" name="amount" min="0.01" max="1000000" step="0.01" inputmode="decimal" required></label>
    </div><button class="button secondary" type="submit">Record payment</button></form>
    <details class="payment-details"><summary>Verified payment instructions</summary>
      ${Object.entries(instructions).length ? `<dl class="order-summary">${Object.entries(instructions).map(([method, text]) =>
        `<div><dt>${escape(method)}</dt><dd>${escape(text)}</dd></div>`).join('')}</dl>`
        : '<p>No verified business payment details have been configured.</p>'}</details>
  </section>`;
}

function showError(error) {
  statusLine.textContent = error.message;
}

async function showOrder(id, notice = '') {
  const base = `/api/owner/orders/${encodeURIComponent(id)}`;
  const { order, statuses, methods, paymentDetails, demo } = await api(base);
  const { customer, details } = order;
  const tel = customer.phone.replace(/[^\d+]/g, '');
  panel.innerHTML = `<h2>${escape(order.id)}</h2><p class="order-timestamp">Received ${date(order.createdAt)}</p>
    <section class="owner-block" aria-labelledby="customer-heading"><h3 id="customer-heading">${escape(customer.name)}</h3>
      <p>Preferred contact: ${escape(customer.contact)}</p>
      <div class="owner-contact"><a class="text-link" href="mailto:${encodeURIComponent(customer.email)}?subject=${encodeURIComponent('Your TYE DYE request ' + id)}">Email ${escape(customer.email)}</a>
        <a class="text-link" href="tel:${escape(tel)}">Call ${escape(customer.phone)}</a>
        <a class="text-link" href="sms:${escape(tel)}">Send a text</a></div>
      ${fields(details)}
      ${details.photo ? `<figure class="selected-inspiration"><img src="${escape(details.photo.src)}" alt="${escape(details.photo.alt)}"><figcaption>Selected inspiration · ${escape(details.photo.alt)}</figcaption></figure>` : ''}
      ${order.attachments.length ? `<h4>Reference photographs</h4><div class="owner-references">${order.attachments.map((photo, index) =>
        `<a href="${base}/photos/${encodeURIComponent(photo.id)}"><img loading="lazy" src="${base}/photos/${encodeURIComponent(photo.id)}" alt="Customer reference photograph ${index + 1}"></a>`).join('')}</div>` : ''}
      <h4>Email notifications</h4><ul>${order.emails.map(email => {
        const delivery = email.sent_at ? (demo ? 'Captured in preview' : 'Accepted for delivery') : email.attempt >= 5 ? 'Needs attention' : 'Queued';
        return `<li>${email.kind === 'owner' ? 'Owner' : 'Customer'}: ${delivery}${email.attempt ? ` · ${email.attempt} attempt(s)` : ''}</li>`;
      }).join('')}</ul>
      ${order.emails.some(email => !email.sent_at && email.attempt >= 5) ? '<button class="button secondary" id="retry-order-email">Retry unsent email</button>' : ''}
    </section>
    <section class="owner-block" aria-labelledby="quote-heading"><h3 id="quote-heading">Quote, Production & Fulfillment</h3>${quoteForm(order, statuses, methods)}</section>
    ${paySection(order, methods, paymentDetails)}`;
  panel.hidden = false;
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
  }, 'Order changes saved.');

  const payment = panel.querySelector('#owner-payment');
  const paymentKey = crypto.randomUUID();
  bindAction(payment, 'submit', () => api(base + '/payments', {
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

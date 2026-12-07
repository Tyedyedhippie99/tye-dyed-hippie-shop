import { defaultPricing, priceLabel, priceRows, signaturePrices } from './pricing.js';

const live = fetch('/api/pricing').then(response => {
  if (!response.ok) throw new Error('Live pricing unavailable.');
  return response.json();
}).then(({ book }) => book).catch(() => defaultPricing);

function fillRows(node, rows) {
  const items = rows.map(([label, price]) => {
    const row = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = label;
    const amount = document.createElement('td');
    amount.textContent = price;
    row.append(name, amount);
    return row;
  });
  node.querySelector('tbody').replaceChildren(...items);
  node.hidden = !items.length;
}

live.then(book => {
  for (const node of document.querySelectorAll('[data-price-badge]')) {
    const { priceBadge, design, variant } = node.dataset;
    const copy = priceLabel(book, priceBadge, design, variant);
    node.hidden = !copy;
    node.textContent = copy ? copy + (copy === 'Request a Custom Quote' ? '' : ' · USD, plus shipping') : '';
    const card = node.closest('.order-card, .flagship-card');
    const action = card?.querySelector('.card-order, .storefront-actions .button');
    if (action) action.hidden = !copy;
    if (action?.classList.contains('card-order')) {
      const label = copy.includes('Quote') || book.products[priceBadge]?.base === null ? 'Request a Custom Quote' : 'Order Now';
      action.firstChild.textContent = label + ' ';
      action.setAttribute('aria-label', label + ' — ' + card.querySelector('h3').textContent);
    }
  }
  for (const node of document.querySelectorAll('[data-price-table]')) {
    fillRows(node, priceRows(book, node.dataset.priceTable, '', node.dataset.priceVariant));
  }
  for (const node of document.querySelectorAll('[data-signature-pricing]')) fillRows(node, signaturePrices(book, node.dataset.signaturePricing));
  const inventory = document.querySelector('[data-price-directory]');
  if (!inventory) return;
  for (const [id, product] of Object.entries(book.products)) {
    let card = [...inventory.children].find(entry => entry.dataset.productId === id);
    if (!card && product.available !== false) {
      card = document.createElement('section');
      card.className = 'price-directory-card';
      card.dataset.productId = id;
      card.innerHTML = '<h2></h2><table><tbody></tbody></table><a class="button secondary">Order Now</a>';
      inventory.append(card);
    }
    if (!card) continue;
    card.hidden = product.available === false;
    card.querySelector('h2').textContent = product.name;
    fillRows(card.querySelector('table'), priceRows(book, id));
    const link = card.querySelector('a');
    link.href = card.dataset.listingPath || '/custom/?' + new URLSearchParams({ product: id });
    link.textContent = card.dataset.listingPath ? 'View Custom Options' : priceLabel(book, id).includes('Quote') ? 'Request a Custom Quote' : 'Order Now';
  }
});

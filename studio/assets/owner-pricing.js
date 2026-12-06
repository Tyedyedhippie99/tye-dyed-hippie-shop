import { defaultPricing, validatePricing } from './pricing.js';

const form = document.querySelector('#pricing-editor');
const feedback = document.querySelector('#pricing-status');
const productPicker = document.querySelector('#pricing-product');
const optionPicker = document.querySelector('#pricing-option');
const editor = document.querySelector('#pricing-rule');
const design = document.querySelector('#pricing-design');
const designName = document.querySelector('#pricing-design-name');
const button = document.querySelector('#pricing-save');
let book;
let version;
let active;
let parent;
let dirty = false;
const esc = (value = '') => String(value).replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const dollars = cents => Number.isInteger(cents) ? (cents / 100).toFixed(2) : '';
const cents = input => input === '' ? undefined : Math.round(Number(input) * 100);

function setChoices(select, choices, selected) {
  select.replaceChildren(...choices.map(([id, name]) => new Option(name, id)));
  if (choices.some(([id]) => id === selected)) select.value = selected;
}

function refreshPickers(product = productPicker.value, option = optionPicker.value, selectedDesign = design.value) {
  setChoices(productPicker, Object.entries(book.products).map(([id, item]) => [id, item.name]), product);
  setChoices(design, Object.entries(book.designs), selectedDesign);
  designName.value = book.designs[design.value];
  setChoices(optionPicker, [['', 'Product defaults'], ...(book.products[productPicker.value].variants || []).map(item =>
    [item.id, item.name])], option);
  render();
}

const priceField = (field, title, amount) => `<label>${title} (USD)
  <input name="${field}" type="number" min="0" max="10000" step=".01" inputmode="decimal" value="${dollars(amount)}"></label>`;

function render() {
  dirty = false;
  parent = book.products[productPicker.value];
  active = parent.variants?.find(item => item.id === optionPicker.value) || parent;
  const actual = active === parent ? parent : { ...parent, ...active };
  const sizes = actual.sizes || [];
  editor.innerHTML = `
    <div class="form-row">
      <label>Name <input name="ruleName" value="${esc(active.name)}" maxlength="100" required></label>
      <label class="editor-toggle"><input name="available" type="checkbox"${active.available !== false ? ' checked' : ''}> Available to request</label>
      <label>Pricing <select name="kind"><option value="fixed"${actual.base != null ? ' selected' : ''}>Listed price</option><option value="quote"${actual.base == null ? ' selected' : ''}>Personal quote</option></select></label>
      ${priceField('base', 'Base price', actual.base)}
      ${priceField('min', 'Quote starting price', actual.quote?.min)}
      ${priceField('max', 'Quote top of range', actual.quote?.max)}
      <label class="editor-toggle"><input name="pending" type="checkbox"${actual.quote?.pending ? ' checked' : ''}> Price pending confirmation</label>
      <label class="editor-toggle"><input name="typical" type="checkbox"${actual.quote?.typical ? ' checked' : ''}> Show a typical quote range</label>
      <label>Size input <select name="sizeMode">
        ${[['listed', 'Listed sizes'], ['custom', 'Ask for a size'], ['none', 'No size needed'], ['pair', 'Two individual sizes'], ['dimensions', 'Ask for dimensions']]
          .map(([id, label]) => `<option value="${id}"${(actual.sizeMode || 'listed') === id ? ' selected' : ''}>${label}</option>`).join('')}
      </select></label>
      <label>Price and quantity unit <select name="unit"><option value="item">Item</option><option value="pair"${actual.unit === 'pair' ? ' selected' : ''}>Pair</option></select></label>
      <label>Listed sizes separated by commas <input name="sizes" maxlength="600" value="${esc(sizes.join(', '))}"></label>
    </div>
    <p class="form-help">As you add sizes, their pricing and availability rows appear below. A blank size price uses the base price. When you enter size prices, enter one for every listed size.</p>
    <fieldset class="price-editor-set"><legend>Sizes, surcharges and availability</legend>
      ${sizes.map((size, index) => `<div class="price-editor-row"><strong>${esc(size)}</strong>
        ${priceField('size-price-' + index, 'Size price', actual.sizePrices?.[size])}
        ${priceField('surcharge-' + index, 'Surcharge', actual.surcharges?.[size])}
        ${actual.includes ? `<label>Pillowcases per set <input name="includes-${index}" type="number" min="0" max="100" step="1" value="${esc(actual.includes[size] ?? '')}"></label>` : ''}
        <label class="editor-toggle"><input type="checkbox" name="limited-${index}"${actual.limitedSizes?.includes(size) ? ' checked' : ''}> Limited</label>
        <label class="editor-toggle"><input type="checkbox" name="unavailable-${index}"${actual.unavailableSizes?.includes(size) ? ' checked' : ''}> Unavailable</label>
      </div>`).join('')}
    </fieldset>
    <fieldset class="price-editor-set"><legend>Available designs and upgrades</legend>
      <p class="form-help">Check each design you offer for this selection. Enter zero for an included design.</p>
      ${Object.entries(book.designs).map(([id, title]) => `<div class="price-editor-row">
        <label class="editor-toggle"><input type="checkbox" name="design-${id}"${Object.hasOwn(actual.designs || {}, id) ? ' checked' : ''}> ${esc(title)}</label>
        ${priceField('upgrade-' + id, 'Design upgrade', actual.designs?.[id] ?? 0)}
      </div>`).join('')}
    </fieldset>`;
  editor.dataset.listedSizes = JSON.stringify(sizes);
}

function readRule() {
  if (!active || !dirty) return;
  dirty = false;
  const data = new FormData(form);
  const fixed = data.get('kind') === 'fixed';
  const sizes = data.get('sizes').split(',').map(item => item.trim()).filter(Boolean);
  const previous = JSON.parse(editor.dataset.listedSizes);
  const sizePrices = {};
  const surcharges = {};
  const includes = {};
  const limitedSizes = [];
  const unavailableSizes = [];
  for (const size of sizes) {
    const index = previous.indexOf(size);
    if (index < 0) continue;
    const sizePrice = cents(data.get('size-price-' + index));
    const surcharge = cents(data.get('surcharge-' + index));
    if (sizePrice !== undefined) sizePrices[size] = sizePrice;
    if (surcharge !== undefined) surcharges[size] = surcharge;
    if (data.get('includes-' + index)) includes[size] = Number(data.get('includes-' + index));
    if (data.has('limited-' + index)) limitedSizes.push(size);
    if (data.has('unavailable-' + index)) unavailableSizes.push(size);
  }
  active.name = data.get('ruleName').trim();
  active.available = data.has('available');
  active.base = fixed ? (cents(data.get('base')) ?? (Object.keys(sizePrices).length ? 0 : NaN)) : null;
  active.sizeMode = data.get('sizeMode');
  active.unit = data.get('unit');
  active.sizes = sizes;
  active.sizePrices = Object.keys(sizePrices).length ? sizePrices : null;
  active.surcharges = surcharges;
  active.limitedSizes = limitedSizes;
  active.unavailableSizes = unavailableSizes;
  if (Object.keys(includes).length) active.includes = includes;
  active.designs = Object.fromEntries(Object.keys(book.designs).filter(id => data.has('design-' + id))
    .map(id => [id, cents(data.get('upgrade-' + id)) ?? 0]));
  const min = cents(data.get('min'));
  const max = cents(data.get('max'));
  active.quote = min !== undefined || max !== undefined || data.has('pending') || data.has('typical')
    ? { min, max, pending: data.has('pending'), typical: data.has('typical') } : null;
}

function newId(name, taken) {
  const stem = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'custom';
  let candidate = stem;
  for (let index = 2; taken.has(candidate) || ['constructor', 'prototype'].includes(candidate); index++) candidate = stem + '-' + index;
  return candidate;
}

for (const select of [productPicker, optionPicker, design]) select.addEventListener('change', () => {
  readRule();
  refreshPickers(productPicker.value, select === productPicker ? '' : optionPicker.value);
});
designName.addEventListener('change', () => {
  if (designName.value.trim()) book.designs[design.value] = designName.value.trim();
  readRule();
  refreshPickers();
});
editor.addEventListener('input', () => { dirty = true; });
editor.addEventListener('change', event => {
  if (event.target.name !== 'sizes') return;
  readRule();
  render();
});
for (const control of document.querySelectorAll('[data-add-price]')) control.addEventListener('click', () => {
  readRule();
  const kind = control.dataset.addPrice;
  const name = window.prompt('Name for the new ' + kind)?.trim().slice(0, 100);
  if (!name) return;
  if (kind === 'product') {
    const id = newId(name, new Set(Object.keys(book.products)));
    book.products[id] = { name, base: null, designs: { 'artist-choice': 0 }, sizeMode: 'custom' };
    refreshPickers(id, '');
  } else if (kind === 'design') {
    const id = newId(name, new Set(Object.keys(book.designs)));
    book.designs[id] = name;
    refreshPickers(productPicker.value, optionPicker.value, id);
  } else {
    const variants = parent.variants ||= [];
    const id = newId(name, new Set(variants.map(item => item.id)));
    variants.push({ id, name });
    refreshPickers(productPicker.value, id);
  }
});

async function request(options) {
  const response = await fetch('/api/owner/pricing', options);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'Pricing could not be loaded.');
  return payload;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  readRule();
  const error = validatePricing(book);
  if (error) { feedback.textContent = error; return; }
  button.disabled = true;
  try {
    const saved = await request({ method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ book, version }) });
    version = saved.version;
    feedback.textContent = 'Pricing saved. The storefront now uses these prices.';
  } catch (error) {
    feedback.textContent = error.message;
  } finally { button.disabled = false; }
});
request().then(result => {
  book = structuredClone(result.book || defaultPricing);
  version = result.version;
  refreshPickers();
  form.hidden = false;
  feedback.textContent = '';
}).catch(error => { feedback.textContent = error.message; });

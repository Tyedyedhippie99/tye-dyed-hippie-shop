import { orderReferral } from './sharing.js?v=5';
import { isSleeveChoiceShirt, moneyUSD, priceEstimate, priceLabel, priceRule, shirtSleeveOptions, surpriseModes } from './pricing.js?v=3';

const form = document.querySelector('#custom-order');
const availability = document.querySelector('#custom-availability');
const confirmation = document.querySelector('#request-confirmation');
const selected = document.querySelector('#selected-inspiration');
const artwork = document.querySelector('#order-artwork');
const status = form.querySelector('.form-status');
const submit = form.querySelector('button[type="submit"]');
const design = form.elements.design;
const product = form.elements.product;
const sleeves = form.querySelector('#shirt-sleeves');
const collection = form.elements.collection;
const inspiration = form.elements.inspiration;
const matchingHearts = 'two-hearts-become-one';
const requestKey = crypto.randomUUID();
let widget;
let catalog;
let demo = false;
let pricing;
let rule;
let mixed = false;
let reference;
let fixedPhoto;
const estimate = document.querySelector('#order-estimate');
const counts = document.querySelector('#overall-matching-sizes');
const quantity = form.elements.quantity;

function selectPhoto() {
  const photo = fixedPhoto || catalog.photos.find(entry => entry.id === inspiration.value);
  artwork.hidden = !photo;
  if (!photo) return;
  const img = selected.querySelector('img');
  img.src = reference ? photo.src : photo.thumb || photo.src;
  img.alt = photo.alt;
  selected.querySelector('figcaption').textContent = [reference?.name, photo.pair, photo.title !== reference?.name ? photo.title || photo.alt : ''].filter(Boolean).join(' · ');
}

function orderPhotos(photoId = inspiration.value) {
  if (fixedPhoto || reference) {
    inspiration.replaceChildren(fixedPhoto ? new Option(fixedPhoto.title || reference?.name || fixedPhoto.alt, fixedPhoto.id) : new Option('No photo selected', ''));
    inspiration.disabled = true;
    document.querySelector('#inspiration-picker').hidden = true;
    document.querySelector('#listing-inspiration-note').hidden = false;
    selectPhoto();
    return;
  }
  const pair = product.value === matchingHearts;
  const relevant = catalog.photos.filter(photo => pair ? photo.pair : photo.product === product.value || photo.design === design.value);
  const other = pair ? [] : catalog.photos.filter(photo => !relevant.includes(photo));
  inspiration.replaceChildren(new Option('No photo selected', ''));
  for (const [label, photos] of [[pair ? 'Matching heart shirt examples' : 'Design and product inspiration', relevant], ['More gallery photographs', other]]) {
    if (!photos.length) continue;
    const group = document.createElement('optgroup');
    group.label = label;
    group.append(...photos.map(photo => new Option(photo.title || photo.alt, photo.id)));
    inspiration.append(group);
  }
  if ([...inspiration.options].some(option => option.value === photoId)) inspiration.value = photoId;
  selectPhoto();
}

function field(selector, enabled, required = false) {
  const label = form.querySelector(selector);
  const input = label.querySelector('input, select');
  label.hidden = !enabled;
  input.disabled = !enabled;
  input.required = enabled && required;
}

function options(el, choices, selected, prompt) {
  el.replaceChildren(...(prompt ? [new Option(prompt, '')] : []), ...choices.map(([id, label]) => new Option(label, id)));
  if (choices.some(([id]) => id === selected)) el.value = selected;
}

function selectProduct(variant = '', requestedDesign = design.value) {
  const item = pricing.book.products[product.value];
  const choices = (item?.variants || []).filter(option => option.available !== false);
  options(collection, choices.map(({ id, name }) => [id, name]), variant);
  field('#collection-field', choices.length > 0, true);
  selectOptions(requestedDesign);
}

function syncSleeveOptions() {
  const choices = isSleeveChoiceShirt(product.value) ? shirtSleeveOptions(pricing.book, design.value) : [];
  options(sleeves, choices, product.value);
  field('#shirt-sleeves-field', choices.length > 1);
}

function selectOptions(requestedDesign) {
  rule = priceRule(pricing.book, product.value, collection.value);
  const overalls = product.value === 'overalls';
  const family = product.value === 'family';
  mixed = overalls && Boolean(collection.value) && collection.value !== 'individual';
  const pair = rule?.sizeMode === 'pair';
  const custom = rule?.sizeMode === 'custom' || rule?.sizeMode === 'dimensions';
  const available = (rule?.sizes || []).filter(size => !rule.unavailableSizes?.includes(size));
  const sizes = available.map(size => [size, rule?.limitedSizes?.includes(size)
    ? size + (product.value === 'tank-top' ? ' · subject to garment availability' : ' · limited availability, subject to confirmation') : size]);
  for (const input of [form.elements.listedSize, form.elements.firstShirtSize, form.elements.secondShirtSize]) {
    options(input, sizes, input.value, 'Choose a size');
  }
  options(design, Object.keys(rule?.designs || {}).map(id => [id, pricing.book.designs[id]]), requestedDesign);
  syncSleeveOptions();
  field('#priced-size-field', Boolean(rule?.sizes?.length) && !mixed && !pair, true);
  field('#regular-size-field', custom, true);
  field('#first-shirt-size', pair, true);
  field('#second-shirt-size', pair, true);
  field('#other-product-field', product.value === 'other', true);
  const pillowcases = priceRule(pricing.book, 'bedding', 'pillowcases');
  field('#extra-pairs-field', product.value === 'bedding' && collection.value === 'complete-set' && Number.isInteger(pillowcases?.base));
  document.querySelector('#regular-size-label').textContent = family ? 'Family sizes' : rule?.sizeMode === 'dimensions' ? 'Preferred dimensions' : 'Preferred size';
  form.elements.customSize.placeholder = family ? 'For example, adult M, youth L or still deciding' : '';
  document.querySelector('#family-order-help').hidden = !family;
  document.querySelector('#order-notes-label').textContent = family ? 'Garments, designs and colors for each person' : 'Special requests';
  const notes = form.elements.special;
  if (family) notes.setAttribute('aria-describedby', 'family-order-help');
  else notes.removeAttribute('aria-describedby');
  for (const label of form.querySelectorAll('.overall-measure')) {
    label.hidden = !overalls;
    label.querySelector('input').disabled = !overalls;
  }
  document.querySelector('#custom-overalls-sizing').hidden = !overalls;
  const saved = new Map([...counts.querySelectorAll('input')].map(input => [input.name, input.value]));
  for (const field of counts.querySelectorAll('label')) field.remove();
  for (const [size, title] of mixed ? sizes : []) {
    const label = document.createElement('label');
    label.textContent = title;
    const input = document.createElement('input');
    const key = 'count-' + size;
    Object.assign(input, { name: key, type: 'number', min: '0', max: '999', value: saved.get(key) || '0', inputMode: 'numeric' });
    label.append(input);
    counts.append(label);
  }
  counts.hidden = !mixed;
  if (quantity.readOnly && !mixed) quantity.value = '1';
  quantity.readOnly = mixed;
  document.querySelector('#quantity-label').textContent = family ? 'Total garments' : rule?.unit === 'pair' ? 'Quantity (pairs)' : 'Quantity';
  showEstimate();
}

function getSelection() {
  if (reference?.intent === 'ready') return { quantity: Number(quantity.value) };
  const size = form.elements.listedSize.disabled
    ? (form.elements.customSize.disabled ? '' : form.elements.customSize.value) : form.elements.listedSize.value;
  const mixedCounts = mixed ? [...counts.querySelectorAll('input')].map(input => [input.name.slice(6), Number(input.value)]).filter(([, count]) => count) : undefined;
  if (mixed) quantity.value = String(mixedCounts.reduce((total, [, count]) => total + count, 0));
  return { product: product.value, variant: collection.value, design: design.value, size, quantity: Number(quantity.value),
    first: form.elements.firstShirtSize.value, second: form.elements.secondShirtSize.value, counts: mixedCounts,
    extraPairs: form.elements.extraPairs.disabled ? 0 : Number(form.elements.extraPairs.value) };
}

function estimateFor(selection) {
  if (reference?.intent !== 'ready') return priceEstimate(pricing.book, selection);
  if (!Number.isInteger(selection.quantity) || selection.quantity < 1 || selection.quantity > reference.quantity) {
    return { error: 'Check the quantity available on this listing.' };
  }
  const base = reference.priceMinor * selection.quantity;
  return { base, subtotal: base, quantity: selection.quantity, unit: 'item' };
}

function showEstimate() {
  if (!pricing) return;
  const selected = getSelection();
  const price = estimateFor(selected);
  const lines = [];
  if (price.error) {
    lines.push(price.error);
  } else if (price.quote) {
    lines.push(priceLabel(pricing.book, selected.product, selected.design, selected.variant));
    if (selected.product === 'dress' && price.quote.min && price.quote.max) {
      lines.push(`Typical range ${moneyUSD(price.quote.min)}–${moneyUSD(price.quote.max)}. I’ll confirm the final price personally.`);
    } else lines.push('I’ll confirm your product price personally.');
  } else {
    lines.push(`${reference?.intent === 'ready' ? 'Product subtotal' : 'Estimated product subtotal'} ${moneyUSD(price.subtotal)}`);
    lines.push(`Product price ${moneyUSD(price.base)} for ${price.quantity} ${price.unit}${price.quantity === 1 ? '' : 's'}`);
    if (price.designUpgrade) lines.push(`Design upgrade +${moneyUSD(price.designUpgrade)}`);
    if (price.sizeSurcharge) lines.push(`Size surcharge +${moneyUSD(price.sizeSurcharge)}`);
    if (price.extras) lines.push(`${price.extraPairs} matching pillowcase pair${price.extraPairs > 1 ? 's' : ''} +${moneyUSD(price.extras)}`);
    if (price.pillowcases) lines.push(`Each set includes a fitted sheet, flat sheet and ${price.pillowcases} pillowcase${price.pillowcases === 1 ? '' : 's'}.`);
  }
  if (price.limited?.length) lines.push(selected.product === 'tank-top' ? 'I’ll confirm 4XL tank top availability personally.'
    : `${price.limited.join(', ')} has limited availability and is subject to my personal confirmation.`);
  lines.push(reference?.intent === 'ready'
    ? 'I’ll confirm availability, shipping or pickup, any applicable taxes, and payment arrangements. No payment is due now.'
    : 'I’ll confirm shipping and any applicable taxes personally. No payment is due now.');
  estimate.replaceChildren(...lines.map((line, index) => {
    const item = document.createElement(index === 0 ? 'strong' : 'p');
    item.textContent = line;
    return item;
  }));
}

function setDestination() {
  field('#destination-field', form.elements.fulfillment.value === 'Shipping', true);
}

function loadChallenge(sitekey) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=renderOrderChallenge&render=explicit';
    script.async = true;
    const challengeFailed = () => {
      delete window.renderOrderChallenge;
      reject(new Error('The spam check could not load. Refresh this page to try again.'));
    };
    window.renderOrderChallenge = () => {
      delete window.renderOrderChallenge;
      try {
        const width = document.querySelector('#order-challenge').clientWidth;
        widget = window.turnstile.render('#order-challenge', { sitekey, action: 'custom_order', size: width < 300 ? 'compact' : 'flexible' });
        resolve();
      } catch { challengeFailed(); }
    };
    script.onerror = challengeFailed;
    document.head.append(script);
  });
}

async function prepareForm() {
  const query = new URLSearchParams(location.search);
  const requestedSurprise = query.get('surprise');
  const surprise = !query.has('listing') && Object.hasOwn(surpriseModes, requestedSurprise) ? requestedSurprise : '';
  const linked = new URLSearchParams();
  if (query.has('listing')) for (const field of ['listing', 'photo', 'intent']) {
    if (query.has(field)) linked.set(field, query.get(field));
  }
  const response = await fetch('/api/custom/config' + (linked.size ? '?' + linked : ''));
  const config = await response.json();
  if (!response.ok) throw new Error(config.error || 'The custom request form could not be loaded.');
  if (!config.enabled) {
    availability.textContent = 'I’ll open online custom requests when the shop is ready.';
    return;
  }
  catalog = config.catalog;
  pricing = config.pricing;
  demo = config.demo;
  reference = config.reference;
  form.elements.listing.value = linked.get('listing') || '';
  form.elements.intent.value = reference?.intent || '';
  form.elements.surprise.value = surprise;
  const linkedPhoto = surprise ? null : catalog.photos.find(photo => photo.id === query.get('photo'));
  fixedPhoto = reference?.photo || linkedPhoto;
  if (reference?.intent === 'ready') {
    for (const section of form.querySelectorAll('[data-custom-only]')) {
      section.hidden = true;
      for (const input of section.querySelectorAll('input, select, textarea')) input.disabled = true;
    }
    document.querySelector('#custom-order-heading').textContent = 'Request This In-Stock Item';
    document.querySelector('#order-notes-label').textContent = 'Order notes (optional)';
    document.querySelector('#order-contact-help').textContent = 'I’ll use your contact details to follow up about this item.';
    quantity.readOnly = reference.quantity === 1;
    quantity.max = String(reference.quantity);
    submit.firstChild.textContent = 'Send order request ';
    document.querySelector('#listing-inspiration-note').textContent = reference.size
      ? `Size ${reference.size} · ${moneyUSD(reference.priceMinor)} each`
      : `${moneyUSD(reference.priceMinor)} each`;
    showEstimate();
  } else {
    const initialDesign = surprise ? 'standard' : query.get('design') || reference?.design || linkedPhoto?.design;
    const initialProduct = surprise ? 'shirt' : query.get('product') || reference?.product || linkedPhoto?.product;
    options(product, Object.entries(pricing.book.products).filter(([, item]) => item.available !== false)
      .map(([id, { name }]) => [id, name]), initialProduct, 'Choose a product');
    selectProduct(surprise ? '' : query.get('collection') || reference?.collection || '', initialDesign);
    if (reference && initialProduct === 'other') form.elements.otherProduct.value = reference.name;
  }
  if (surprise) {
    for (const section of form.querySelectorAll('[data-surprise-hide]')) {
      section.hidden = true;
      const inputs = section.querySelectorAll('input, select, textarea');
      for (const input of inputs) input.disabled = true;
    }
    document.querySelector('#custom-order-heading').textContent = surpriseModes[surprise];
    document.querySelector('#surprise-order-help').hidden = false;
    document.querySelector('#order-notes-label').textContent = surprise === 'relationship' ? 'How do we know each other? (optional)' : 'Order notes (optional)';
    form.elements.special.placeholder = '';
    document.querySelector('#order-contact-help').textContent = 'I’ll use your contact details to follow up about your request.';
    submit.firstChild.textContent = 'Send my surprise request ';
  } else orderPhotos(query.get('photo'));
  setDestination();
  availability.textContent = demo ? 'Private test preview. Use sample information only. Email is captured locally.' : '';
  form.hidden = false;
  if (config.siteKey) {
    try { await loadChallenge(config.siteKey); }
    catch (error) {
      status.textContent = error.message;
      return;
    }
  }
  submit.disabled = false;
}

design.addEventListener('change', () => {
  syncSleeveOptions();
  orderPhotos();
});
product.addEventListener('change', () => {
  selectProduct();
  orderPhotos();
});
sleeves.addEventListener('change', () => {
  product.value = sleeves.value;
  selectProduct();
  orderPhotos();
});
inspiration.addEventListener('change', selectPhoto);
collection.addEventListener('change', () => {
  selectOptions(design.value);
  orderPhotos();
});
form.elements.fulfillment.addEventListener('change', setDestination);
for (const name of ['change', 'input']) form.addEventListener(name, showEstimate);

form.addEventListener('submit', async event => {
  event.preventDefault();
  const files = form.elements.references.files;
  if (files.length > 3 || [...files].some(file => file.size > 1_500_000)) {
    status.textContent = 'Use up to three photos, each 1.5 MB or smaller.';
    return;
  }
  const selection = getSelection();
  const price = estimateFor(selection);
  if (price.error) {
    status.textContent = price.error;
    return;
  }
  const data = new FormData(form);
  if (reference?.intent !== 'ready') data.set('size', selection.size);
  data.set('pricingVersion', String(pricing.version));
  data.set('requestKey', requestKey);
  data.set('referral', orderReferral());
  if (fixedPhoto) data.set('inspiration', fixedPhoto.id);
  submit.disabled = true;
  status.textContent = 'Saving your request…';
  try {
    const response = await fetch('/api/custom/requests', { method: 'POST', body: data });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'The request could not be saved. Try again.');
    if (!result.requestNumber) throw new Error('The request could not be confirmed. Try again.');
    confirmation.textContent = demo
      ? `Test request saved. Your request number is ${result.requestNumber}. Notification emails are captured in this preview.`
      : reference?.intent === 'ready'
        ? `I received your order request ${result.requestNumber}. I’ll confirm availability, delivery, any applicable taxes, and payment arrangements. No payment is due now.`
        : `Thanks for sending me your idea! Your request number is ${result.requestNumber}. I’ll be in touch about your design and pricing. No payment or deposit is due.`;
    confirmation.hidden = false;
    form.reset();
    form.hidden = true;
    confirmation.focus();
  } catch (error) {
    status.textContent = error.message || 'The request could not be saved. Try again.';
    if (widget != null) window.turnstile.reset(widget);
  } finally {
    submit.disabled = false;
  }
});

prepareForm().catch(error => {
  availability.textContent = error.message || 'Custom requests are temporarily unavailable.';
});

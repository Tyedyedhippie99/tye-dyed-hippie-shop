const form = document.querySelector('#custom-order');
const availability = document.querySelector('#custom-availability');
const confirmation = document.querySelector('#request-confirmation');
const selected = document.querySelector('#selected-inspiration');
const status = form.querySelector('.form-status');
const submit = form.querySelector('button[type="submit"]');
const design = form.elements.design;
const product = form.elements.product;
const collection = form.elements.collection;
const inspiration = form.elements.inspiration;
const matchingHearts = 'two-hearts-become-one';
const requestKey = crypto.randomUUID();
let widget;
let catalog;
let demo = false;

function selectPhoto() {
  const photo = catalog.photos.find(entry => entry.id === inspiration.value);
  selected.hidden = !photo;
  if (!photo) return;
  const img = selected.querySelector('img');
  img.src = photo.thumb || photo.src;
  img.alt = photo.alt;
  selected.querySelector('figcaption').textContent = [photo.pair, photo.title || photo.alt].filter(Boolean).join(' · ');
}

function orderPhotos(photoId = inspiration.value) {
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

function matchingSizes() {
  const visible = product.value === 'overalls' && collection.value !== 'individual';
  const sizes = document.querySelector('#overall-matching-sizes');
  sizes.hidden = !visible;
  for (const option of sizes.querySelectorAll('input')) option.disabled = !visible;
}

function selectProduct(collectionId = '') {
  const item = catalog.products.find(entry => entry.id === product.value);
  const bedding = item?.id === 'bedding';
  const overalls = item?.id === 'overalls';
  const pair = item?.id === matchingHearts;
  const variants = item?.variants || [];
  document.querySelector('#collection-label').textContent = bedding ? 'Bedding combination' : 'Overalls collection';
  collection.replaceChildren(...variants.map(([id, name]) => new Option(name, id)));
  if (variants.some(([id]) => id === collectionId)) collection.value = collectionId;
  field('#collection-field', Boolean(variants.length), true);
  field('#regular-size-field', !bedding && !overalls && !pair, true);
  field('#first-shirt-size', pair, true);
  field('#second-shirt-size', pair, true);
  const quantity = form.elements.quantity;
  if (pair) {
    design.value = 'hearts';
    quantity.value = '2';
  } else if (quantity.readOnly) {
    quantity.value = '1';
  }
  quantity.readOnly = pair;
  for (const option of design.options) option.disabled = pair && option.value !== 'hearts';
  field('#overalls-size-field', overalls, true);
  field('#bedding-size-field', bedding, true);
  field('#other-product-field', item?.id === 'other', true);
  for (const label of form.querySelectorAll('.overall-measure')) {
    label.hidden = !overalls;
    label.querySelector('input').disabled = !overalls;
  }
  document.querySelector('#custom-overalls-sizing').hidden = !overalls;
  matchingSizes();
}

function loadChallenge(sitekey) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => window.turnstile.ready(() => {
      widget = window.turnstile.render('#order-challenge', { sitekey, action: 'custom_order' });
      resolve();
    });
    script.onerror = () => reject(new Error('The spam check could not load. Refresh this page to try again.'));
    document.head.append(script);
  });
}

async function prepareForm() {
  const response = await fetch('/api/custom/config');
  const config = await response.json();
  if (!response.ok || !config.enabled) {
    availability.textContent = 'I’ll open online custom requests when the shop is ready.';
    return;
  }
  catalog = config.catalog;
  demo = config.demo;
  const query = new URLSearchParams(location.search);
  const linkedPhoto = catalog.photos.find(photo => photo.id === query.get('photo'));
  const initialDesign = query.get('design') || linkedPhoto?.design;
  const initialProduct = query.get('product') || linkedPhoto?.product;
  if (catalog.designs.some(entry => entry.id === initialDesign)) design.value = initialDesign;
  if (catalog.products.some(entry => entry.id === initialProduct)) product.value = initialProduct;
  selectProduct(query.get('collection'));
  orderPhotos(query.get('photo'));
  if (config.siteKey) await loadChallenge(config.siteKey);
  availability.textContent = demo ? 'Private test preview. Use sample information only. Email is captured locally.' : '';
  form.hidden = false;
}

design.addEventListener('change', () => orderPhotos());
product.addEventListener('change', () => {
  selectProduct();
  orderPhotos();
});
inspiration.addEventListener('change', selectPhoto);
collection.addEventListener('change', matchingSizes);

form.addEventListener('submit', async event => {
  event.preventDefault();
  const files = form.elements.references.files;
  if (files.length > 3 || [...files].some(file => file.size > 1_500_000)) {
    status.textContent = 'Use up to three photos, each 1.5 MB or smaller.';
    return;
  }
  const data = new FormData(form);
  data.set('requestKey', requestKey);
  submit.disabled = true;
  status.textContent = 'Saving your request…';
  try {
    const response = await fetch('/api/custom/requests', { method: 'POST', body: data });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'The request could not be saved. Try again.');
    if (!result.requestNumber) throw new Error('The request could not be confirmed. Try again.');
    confirmation.textContent = demo
      ? `Test request saved. Your request number is ${result.requestNumber}. Notification emails are captured in this preview.`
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

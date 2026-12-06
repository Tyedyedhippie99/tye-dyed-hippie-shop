const form = document.querySelector('#custom-order');
const availability = document.querySelector('#custom-availability');
const confirmation = document.querySelector('#request-confirmation');
const selected = document.querySelector('#selected-inspiration');
const status = form.querySelector('.form-status');
const submit = form.querySelector('button[type="submit"]');
const design = form.elements.design;
const inspiration = form.elements.inspiration;
const requestKey = crypto.randomUUID();
let widget;
let catalog;
let demo = false;

function selectPhoto() {
  const photo = catalog.find(entry => entry.id === design.value)?.photos.find(entry => entry.id === inspiration.value);
  selected.hidden = !photo;
  if (!photo) return;
  const img = selected.querySelector('img');
  img.src = photo.thumb || photo.src;
  img.alt = photo.alt;
  selected.querySelector('figcaption').textContent = photo.alt;
}

function selectDesign(photoId = '') {
  const photos = catalog.find(entry => entry.id === design.value)?.photos || [];
  inspiration.replaceChildren(new Option('No photo selected', ''), ...photos.map(photo => new Option(photo.alt, photo.id)));
  if (photos.some(photo => photo.id === photoId)) inspiration.value = photoId;
  selectPhoto();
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
    availability.textContent = 'Online custom requests aren’t open yet.';
    return;
  }
  catalog = config.designs;
  demo = config.demo;
  const query = new URLSearchParams(location.search);
  if (catalog.some(entry => entry.id === query.get('design'))) design.value = query.get('design');
  selectDesign(query.get('photo'));
  if (config.siteKey) await loadChallenge(config.siteKey);
  availability.textContent = demo ? 'Private test preview. Use sample information only. Email is captured locally.' : '';
  form.hidden = false;
}

design.addEventListener('change', () => selectDesign());
inspiration.addEventListener('change', selectPhoto);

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
      : `Andrew received your request. Your request number is ${result.requestNumber}. Andrew will contact you about your design and pricing.`;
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

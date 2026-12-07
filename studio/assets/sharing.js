import { caption, html } from './share-markup.js';
import { priceLabel } from './pricing.js';
import { preparedPhoto } from './action-upload.js';

const channels = new Map([['fb','fb'], ['ig','ig'], ['tt','tt'], ['sms','sms'], ['email','email'], ['messenger','messenger']]);
const params = new URLSearchParams(location.search);

function referrerChannel() {
  if (channels.has(params.get('via'))) return channels.get(params.get('via'));
  const source = params.get('utm_source')?.toLowerCase();
  const known = { facebook: 'fb', instagram: 'ig', tiktok: 'tt', messenger: 'messenger', email: 'email', sms: 'sms' };
  if (Object.hasOwn(known, source || '')) return known[source];
  let host = '';
  try { host = new URL(document.referrer).hostname; } catch {}
  for (const [domain, id] of [['facebook.com', 'fb'], ['instagram.com', 'ig'], ['tiktok.com', 'tt'], ['messenger.com', 'messenger'], ['fb.com', 'fb']]) {
    if (host === domain || host.endsWith('.' + domain)) return id;
  }
  if (host === location.hostname) return '';
  return host ? 'referral' : 'direct';
}

const currentChannel = referrerChannel();
const currentListing = document.querySelector('[data-track-listing]')?.dataset.trackListing;
if (currentListing && currentChannel) {
  try { sessionStorage.setItem('tdh-shop-referral', JSON.stringify({ channel: currentChannel, at: Date.now() })); } catch {}
}

export function orderReferral() {
  if (currentChannel && currentChannel !== 'direct') return currentChannel;
  try {
    const previous = JSON.parse(sessionStorage.getItem('tdh-shop-referral'));
    if (previous?.at >= Date.now() - 30 * 60 * 1000 && previous.channel) return previous.channel;
  } catch {}
  return 'direct';
}

function log(id, event, channel) {
  if (!id) return;
  fetch('/api/shop-referral', { method: 'POST', keepalive: true, body: JSON.stringify({ id, event, channel }),
    headers: { 'Content-Type': 'application/json' } }).catch(() => {});
}

if (currentListing) log(currentListing, 'visit', orderReferral());

async function copy(text, message, tools) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(text);
  } catch {
    const input = document.createElement('textarea');
    input.value = text;
    input.setAttribute('aria-label', 'Copy this text');
    const existing = tools.querySelector('textarea');
    existing?.remove();
    tools.append(input);
    input.select();
    if (!document.execCommand('copy')) return 'Select and copy the text shown below.';
    input.remove();
  }
  return message;
}

let book;
let loadingPricing;
const queuedPhotos = new WeakMap();
function warmPricing() {
  loadingPricing ||= fetch('/api/pricing').then(response => response.ok ? response.json() : null)
    .then(entry => { book = entry?.book; }).catch(() => {});
}
async function photoFile(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Use Save Photo to share this picture.');
  const blob = await response.blob();
  const file = new File([blob], 'tye-dyed-hippie.jpg', { type: blob.type });
  return blob.type === 'image/jpeg' ? file : (await preparedPhoto(file)).full;
}
export function activateSharing(scope = document) {
  for (const controls of scope.querySelectorAll('[data-share-id]')) {
    const native = controls.querySelector('[data-share="native"]');
    const photo = controls.querySelector('[data-share="photo"]');
    if (!native || controls.dataset.shareBound) continue;
    controls.dataset.shareBound = 'true';
    native.hidden = !navigator.share;
    if (!navigator.share && controls.querySelector('summary').textContent === 'More sharing options') controls.querySelector('summary').textContent = 'Share Product';
    if (controls.dataset.shareProduct) warmPricing();
    if (photo) {
      const details = controls.querySelector('details');
      details.addEventListener('toggle', () => {
        if (!details.open || !navigator.share || !navigator.canShare || queuedPhotos.has(controls)) return;
        photoFile(controls.dataset.shareImage).then(file => {
          if (navigator.canShare({ files: [file] })) {
            queuedPhotos.set(controls, file);
            photo.hidden = false;
          }
        }).catch(() => {});
      });
    }
  }
}
activateSharing();
document.addEventListener('click', async event => {
  const control = event.target.closest('[data-share]');
  const tools = control?.closest('[data-share-id]');
  if (!tools) return;
  const item = { ...tools.dataset };
  const tag = tools.querySelector('[data-share-channel]')?.value;
  if (channels.has(tag)) {
    const url = new URL(item.shareUrl);
    url.searchParams.set('via', tag);
    item.shareUrl = url.href;
  }
  const kind = control.dataset.share;
  const status = tools.querySelector('[role="status"]');
  if (kind === 'save') {
    event.preventDefault();
    try {
      const file = queuedPhotos.get(tools) || await photoFile(item.shareImage);
      const url = URL.createObjectURL(file);
      const download = document.createElement('a');
      download.href = url;
      download.download = 'tye-dyed-hippie.jpg';
      document.body.append(download);
      download.click();
      download.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      status.textContent = 'JPEG photo ready to upload.';
      log(item.shareId, 'share', 'save');
    } catch {
      const original = document.createElement('a');
      original.href = item.shareImage;
      original.download = '';
      original.click();
      status.textContent = 'Saved the original photo format.';
    }
    return;
  }
  if (control.tagName === 'A') {
    log(item.shareId, 'share', kind);
    return;
  }
  let price = item.sharePrice;
  try {
    if (book && item.shareProduct) price = priceLabel(book, item.shareProduct, item.shareDesign, item.shareVariant) || price;
    if (price?.includes('$') && !price.includes('shipping')) price += ' · USD, plus shipping';
    if (kind === 'native') {
      await navigator.share({ title: item.shareName, text: caption(item, price).split('\n\n').slice(0, -1).join('\n\n'), url: item.shareUrl });
      status.textContent = 'Opened your share menu.';
    } else if (kind === 'photo') {
      const file = queuedPhotos.get(tools);
      if (!file) throw new Error('Use Save Photo on this device.');
      await navigator.share({ title: item.shareName, files: [file] });
      status.textContent = 'Opened your photo share menu.';
    } else {
      status.textContent = kind === 'link'
        ? await copy(item.shareUrl, 'Product link copied.', tools)
        : await copy(caption(item, price), 'Caption copied.', tools);
    }
    log(item.shareId, 'share', kind);
  } catch (error) {
    if (error.name !== 'AbortError') status.textContent = error.message || 'Try Copy Product Link or Save Photo.';
  }
});

for (const element of document.querySelectorAll('[data-live-listings]')) {
  const options = new URLSearchParams();
  if (element.dataset.category) options.set('category', element.dataset.category);
  if (element.dataset.liveListings) options.set('collection', element.dataset.liveListings);
  fetch('/api/listings?' + options).then(response => response.json()).then(({ listings }) => {
    if (!listings?.length) return;
    element.querySelector('[data-empty-listings]')?.remove();
    element.insertAdjacentHTML('afterbegin', `<div class="product-grid">${listings.map(item => `<article class="product-card"><a href="${html(item.path)}">
      <img src="${html(item.image)}" alt="${html(item.alt)}" loading="lazy" decoding="async">
      <div class="product-card-copy"><h3>${html(item.name)}</h3><p>${html(item.price)}</p></div></a></article>`).join('')}</div>`);
  }).catch(() => {});
}

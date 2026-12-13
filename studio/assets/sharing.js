import { caption, html } from './share-markup.js?v=2';
import { priceLabel } from './pricing.js';
import { preparedPhoto } from './action-upload.js';
import { bargainStock, stockTypes } from './shop-stock.js';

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
  tools.querySelector('[data-share-copy]')?.remove();
  try {
    if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
    await navigator.clipboard.writeText(text);
  } catch {
    const input = document.createElement('textarea');
    input.value = text;
    input.readOnly = true;
    input.dataset.shareCopy = '';
    input.setAttribute('aria-label', 'Copy this text');
    tools.append(input);
    input.focus();
    input.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch {}
    if (!copied) return 'Copy the selected text to share it.';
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
  if (blob.type === 'image/jpeg') return new File([blob], 'tye-dyed-hippie.jpg', { type: blob.type });
  const { full } = await preparedPhoto(new File([blob], 'artwork', { type: blob.type }));
  return new File([full], 'tye-dyed-hippie.jpg', { type: full.type });
}
function prepareSharePhoto(controls) {
  if (!queuedPhotos.has(controls)) {
    queuedPhotos.set(controls, photoFile(controls.dataset.shareImage).catch(error => {
      queuedPhotos.delete(controls);
      throw error;
    }));
  }
  return queuedPhotos.get(controls);
}
export function activateSharing(scope = document) {
  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  for (const controls of scope.querySelectorAll('[data-share-id]')) {
    const native = controls.querySelector('[data-share="native"]');
    const photo = controls.querySelector('[data-share="photo"]');
    if (!native || controls.dataset.shareBound) continue;
    controls.dataset.shareBound = 'true';
    native.hidden = !navigator.share;
    if (appleMobile) {
      const text = controls.querySelector('[data-share="sms"]');
      text?.setAttribute('href', text.getAttribute('href').replace('sms:?', 'sms:&'));
    }
    if (controls.dataset.shareProduct) warmPricing();
    if (photo && navigator.share && navigator.canShare) {
      photo.hidden = false;
      const warm = () => { prepareSharePhoto(controls).catch(() => {}); };
      for (const event of ['pointerenter', 'pointerdown', 'focus']) photo.addEventListener(event, warm);
    }
  }
}
activateSharing();
document.addEventListener('click', async event => {
  const control = event.target.closest('[data-share]');
  const tools = control?.closest('[data-share-id]');
  if (!tools) return;
  const item = { ...tools.dataset };
  const kind = control.dataset.share;
  if (channels.has(kind)) {
    const url = new URL(item.shareUrl);
    url.searchParams.set('via', kind);
    item.shareUrl = url.href;
  }
  const status = tools.querySelector('[role="status"]');
  if (kind === 'save') {
    event.preventDefault();
    try {
      const file = await prepareSharePhoto(tools);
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
      document.body.append(original);
      original.click();
      original.remove();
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
    if (kind === 'link') {
      status.textContent = await copy(item.shareUrl, 'Product link copied.', tools);
    } else if (kind === 'ig' || kind === 'tt') {
      const platform = kind === 'ig' ? 'Instagram' : 'TikTok';
      const instruction = item.shareImage
        ? `Caption copied. Tap Save Photo, then upload it and paste the caption in ${platform}.`
        : `Caption copied. Paste it in ${platform}.`;
      status.textContent = await copy(caption(item, price), instruction, tools);
    } else if (kind === 'messenger') {
      let shared = false;
      if (navigator.share) {
        try {
          await navigator.share({ title: item.shareName, url: item.shareUrl });
          shared = true;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }
      status.textContent = shared ? 'Opened your device’s share menu.'
        : await copy(item.shareUrl, 'Link copied. Paste it into your Messenger chat.', tools);
    } else if (kind === 'native') {
      await navigator.share({ title: item.shareName, text: caption(item, price).split('\n\n').slice(0, -1).join('\n\n'), url: item.shareUrl });
      status.textContent = 'Opened your share menu.';
    } else if (kind === 'photo') {
      const file = await prepareSharePhoto(tools);
      if (!navigator.canShare({ files: [file] })) throw new Error();
      await navigator.share({ files: [file] });
      status.textContent = 'Opened your photo share menu.';
    } else {
      status.textContent = await copy(caption(item, price), 'Caption copied.', tools);
    }
    log(item.shareId, 'share', kind);
  } catch (error) {
    if (error.name !== 'AbortError') status.textContent = kind === 'photo' ? 'Use Save Photo to share this picture.' : 'Try Copy link to share on this device.';
  }
});

function freshCard(item) {
  return `<article class="product-card fresh-card">
    <a class="fresh-photos${item.photos.length === 1 ? ' single' : ''}" href="${html(item.path)}" aria-label="See ${html(item.name)}">
      ${item.photos.map(photo => `<img src="${html(photo.src)}" alt="${html(photo.alt)}" width="${html(photo.width)}" height="${html(photo.height)}" loading="lazy" decoding="async">`).join('')}
    </a>
    <div class="product-card-copy">
      <h3><a href="${html(item.path)}">${html(item.name)}</a></h3>
      <p>${html(item.price)}${item.size ? ` · Size ${html(item.size)}` : ''}</p>
      <a class="button" href="${html(item.ready)}" aria-label="Request this finished piece — ${html(item.name)}">Request this finished piece</a>
      ${item.custom ? `<a class="text-link" href="${html(item.custom)}" aria-label="Ask for one like it — ${html(item.name)}">Ask for one like it</a>` : ''}
    </div>
  </article>`;
}

for (const element of document.querySelectorAll('[data-live-listings]')) {
  const fresh = element.dataset.liveListings === 'fresh';
  const options = new URLSearchParams();
  if (element.dataset.category) options.set('category', element.dataset.category);
  if (element.dataset.liveListings) options.set('collection', element.dataset.liveListings);
  const links = element.parentElement.querySelectorAll('[data-stock-filter]');
  const requested = params.get('stock');
  const stock = links.length && stockTypes.some(([type]) => type === requested) ? requested : '';
  if (stock) options.set('stock', stock);
  for (const link of links) {
    if (link.dataset.stockFilter === stock) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const bargainDescription = element.parentElement.querySelector('[data-bargain-description]');
  if (bargainDescription) bargainDescription.hidden = stock !== bargainStock;
  const cards = [...element.querySelectorAll('[data-listing-stock]')];
  for (const card of cards) card.hidden = Boolean(stock && card.dataset.listingStock !== stock);
  const message = element.querySelector('[data-empty-listings]');
  const hasStaticItems = cards.some(card => !card.hidden);
  if (message) message.hidden = hasStaticItems;

  fetch('/api/listings?' + options).then(response => {
    if (!response.ok) throw new Error('Available items could not be loaded.');
    return response.json();
  }).then(({ listings }) => {
    if (message) {
      message.hidden = hasStaticItems || listings.length > 0;
      message.textContent = fresh ? 'I’ll post my newest pieces here as they’re ready.' : stock === 'regular' ? 'There are no finished regular-stock pieces right now. Pick a design from the gallery and I can make one for you.'
        : stock === bargainStock ? 'There are no Bargain Bin pieces available right now.' : 'There are no finished pieces listed here right now.';
    }
    if (!listings.length) return;
    if (fresh) {
      element.insertAdjacentHTML('afterbegin', `<div class="fresh-grid">${listings.map(freshCard).join('')}</div>`);
      return;
    }
    const referenceShelf = element.closest('[data-reference-shelf]');
    if (referenceShelf) referenceShelf.hidden = false;
    element.insertAdjacentHTML('afterbegin', `<div class="product-grid">${listings.map(item => `<article class="product-card"><a href="${html(item.path)}">
      <img src="${html(item.image)}" alt="${html(item.alt)}" loading="lazy" decoding="async">
      <div class="product-card-copy"><h3>${html(item.name)}</h3><p>${html(item.price)}${item.size ? ` · Size ${html(item.size)}` : ''}</p>
        ${item.description ? `<p>${html(item.description)}</p>` : ''}</div></a></article>`).join('')}</div>`);
  }).catch(() => {
    if (message) {
      message.hidden = false;
      message.textContent = 'Available items couldn’t be loaded. Please refresh the page to try again.';
    }
  });
}

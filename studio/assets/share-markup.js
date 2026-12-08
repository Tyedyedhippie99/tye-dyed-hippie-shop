export const html = value => String(value ?? '').replace(/[&<>"']/g, letter => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[letter]);

export const shopOrigin = 'https://shop.tyedyedhippie.com';
export const customOrderPath = '/custom/order/';

export const listingPath = slug => `/shop/piece/${slug}/`;
export const listingPhotoPath = (id, mime) => `/artwork-image/${id}.${mime === 'image/png' ? 'png' : 'jpg'}`;
export const slugify = text => text.normalize('NFKD').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-')
  .slice(0, 62).replace(/^-+|-+$/g, '') || 'tye-dye';

const shareIcons = {
  native: '<circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/>',
  fb: '<path d="M14 21v-8h3l.5-4H14V7c0-1 .5-2 2-2h2V2h-3a5 5 0 0 0-5 5v2H7v4h3v8z"/>',
  ig: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
  tt: '<path d="M14 15.5V3h3a5 5 0 0 0 4 4v3a8 8 0 0 1-4-1v6.5a5.5 5.5 0 1 1-5.5-5.5h.5v3h-.5a2.5 2.5 0 1 0 2.5 2.5Z"/>',
  messenger: '<path d="M4 17a8.8 8.8 0 1 1 4 3l-4 1z"/><path d="m7 14 4-4 3 2 3-2"/>',
  sms: '<path d="M4 17a8.8 8.8 0 1 1 4 3l-4 1z"/><path d="M8 10h8m-8 4h5"/>',
  link: '<path d="m10 13 4-4m-7 3-2 2a4 4 0 0 0 6 6l3-3a4 4 0 0 0 0-6m3 1 2-2a4 4 0 0 0-6-6l-3 3a4 4 0 0 0 0 6"/>',
};

function shareIcon(kind) {
  return `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${shareIcons[kind]}</svg>`;
}

function shareTile(kind, label, href) {
  const face = shareIcon(kind) + `<span>${label}</span>`;
  return href
    ? `<a class="share-tile" href="${html(href)}" data-share="${kind}"${kind === 'fb' ? ' target="_blank" rel="noopener noreferrer"' : ''}>${face}</a>`
    : `<button type="button" class="share-tile" data-share="${kind}">${face}</button>`;
}

export function shareTools(item, compact = false) {
  const url = new URL(item.path, shopOrigin).href;
  const taggedUrl = channel => {
    const link = new URL(url);
    link.searchParams.set('via', channel);
    return encodeURIComponent(link.href);
  };
  const facebook = 'https://www.facebook.com/sharer/sharer.php?u=' + taggedUrl('fb');
  const heading = compact ? 'Share this photo' : 'Share this creation';
  return `<div class="share-tools${compact ? ' share-compact' : ''}" role="group" aria-label="${heading}: ${html(item.name)}"
    data-share-id="${html(item.id)}" data-share-url="${html(url)}"
    data-share-name="${html(item.name)}" data-share-description="${html(item.description)}" data-share-status="${html(item.availability)}"
    data-share-price="${html(item.price)}" data-share-product="${html(item.product)}" data-share-design="${html(item.design)}"
    data-share-variant="${html(item.collection)}" data-share-image="${html(item.image)}" data-share-action="${html(item.action || 'Order this design')}">
    ${compact ? '' : `<div class="share-preview">
      ${item.image ? `<img src="${html(item.image)}" width="80" height="80" alt="" loading="lazy" decoding="async">` : ''}
      <div><strong>${html(item.name)}</strong>${item.availability ? `<span>${html(item.availability)}</span>` : ''}</div>
    </div>`}
    <p class="share-heading">${shareIcon('native')} ${heading}</p>
    <div class="share-grid">
      ${shareTile('fb', 'Facebook', facebook)}
      ${shareTile('ig', 'Instagram')}
      ${shareTile('tt', 'TikTok')}
      ${shareTile('messenger', 'Messenger')}
      ${shareTile('sms', 'Text message', 'sms:?body=' + taggedUrl('sms'))}
      ${shareTile('link', 'Copy link')}
    </div>
    <div class="share-options">
      <button type="button" data-share="native" hidden>Share menu</button>
      <a href="mailto:?subject=${encodeURIComponent(item.name)}&amp;body=${taggedUrl('email')}" data-share="email">Email</a>
      <button type="button" data-share="caption">Copy caption</button>
      ${item.image ? `<a href="${html(item.image)}" download data-share="save">Save Photo</a>
        <button type="button" data-share="photo" hidden>Share Photo</button>` : ''}
    </div>
    <p class="form-status" role="status"></p>
  </div>`;
}

export function caption(item, price = item.sharePrice) {
  return [item.shareName, price, item.shareDescription, item.shareStatus,
    item.shareAction + ' →', item.shareUrl].filter(Boolean).join('\n\n');
}

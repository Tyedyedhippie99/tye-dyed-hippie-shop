export const html = value => String(value ?? '').replace(/[&<>"']/g, letter => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[letter]);

export const shopOrigin = 'https://shop.tyedyedhippie.com';

export const listingPath = slug => `/shop/piece/${slug}/`;
export const listingPhotoPath = id => `/artwork-image/${id}.jpg`;
export const slugify = text => text.normalize('NFKD').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-')
  .slice(0, 62).replace(/^-+|-+$/g, '') || 'tye-dye';

export function shareTools(item, compact = false) {
  const url = new URL(item.path, shopOrigin).href;
  const facebook = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url + '?via=fb');
  return `<div class="share-tools" data-share-id="${html(item.id)}" data-share-url="${html(url)}"
    data-share-name="${html(item.name)}" data-share-description="${html(item.description)}" data-share-status="${html(item.availability)}"
    data-share-price="${html(item.price)}" data-share-product="${html(item.product)}" data-share-design="${html(item.design)}"
    data-share-variant="${html(item.collection)}" data-share-image="${html(item.image)}" data-share-action="${html(item.action || 'Order this design')}">
    <div class="share-primary">
      <button type="button" class="button" data-share="native" hidden>Share Product</button>
      <button type="button" class="button secondary" data-share="link">Copy Product Link</button>
    </div>
    <details class="share-details"><summary>${compact ? 'Share this photo' : 'More sharing options'}</summary>
    <label class="share-channel">Track a platform (optional)
      <select data-share-channel><option value="">Clean link</option><option value="fb">Facebook</option>
        <option value="ig">Instagram</option><option value="tt">TikTok</option><option value="messenger">Messenger</option></select></label>
    <div class="share-options">
      <button type="button" class="button secondary" data-share="caption">Copy Social Media Caption</button>
      <a href="${html(facebook)}" target="_blank" rel="noopener noreferrer" data-share="fb">Facebook</a>
      <a href="sms:?body=${encodeURIComponent(url + '?via=sms')}" data-share="sms">Text</a>
      <a href="mailto:?subject=${encodeURIComponent(item.name)}&amp;body=${encodeURIComponent(url + '?via=email')}" data-share="email">Email</a>
      ${item.image ? `<a href="${html(item.image)}" download data-share="save">Save Photo</a>
        <button type="button" class="button secondary" data-share="photo" hidden>Share Photo</button>` : ''}
    </div>
    <p class="form-help">Use your device’s share menu for Messenger and other installed apps. For Instagram or TikTok, save the photo and paste the caption into your post. Link placement depends on the app.</p>
    </details><p class="form-status" role="status"></p>
  </div>`;
}

export function caption(item, price = item.sharePrice) {
  return [item.shareName, price, item.shareDescription, item.shareStatus,
    item.shareAction + ' →', item.shareUrl].filter(Boolean).join('\n\n');
}

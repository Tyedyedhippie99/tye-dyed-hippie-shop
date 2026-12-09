import { preparedPhoto, galleryRequest } from './action-upload.js';
import { activateSharing } from './sharing.js?v=3';
import { html, shareTools } from './share-markup.js?v=2';
import { moneyUSD, priceLabel } from './pricing.js';
import { bargainStock, reproducibleShirtTypes, stockFrom, stockTypes } from './shop-stock.js';

const root = document.querySelector('#owner-listing-list');
const editor = document.querySelector('#owner-listing-editor');
const directory = document.querySelector('#owner-share-catalog');
const feedback = document.querySelector('#listing-status');
const reporting = document.querySelector('#owner-referrals');
const endpoint = '/api/owner/listings';
const statuses = [['reference', 'Past artwork · custom orders'], ['available', 'Finished piece · available now'],
  ['sold', 'Sold out'], ['draft', 'Draft · private'], ['archived', 'Archived']];
let book;
let categories;
let shares;
let items;
let offset = 0;
const options = (pairs, selected) => pairs.map(([id, name]) => `<option value="${html(id)}"${id === selected ? ' selected' : ''}>${html(name)}</option>`).join('');

function shareListing(item, photo) {
  const image = photo || item.photos[0];
  const bargain = (item.stockType ?? stockFrom(item.category)) === bargainStock;
  return shareTools({ id: item.trackId, path: item.path + (photo ? photo.id + '/' : ''), name: item.name,
    description: item.size ? `Size ${item.size}. ${item.description}` : item.description,
    availability: item.availability, image: image?.src,
    price: item.status === 'available' && item.priceMinor != null ? moneyUSD(item.priceMinor) + ' plus shipping'
      : bargain ? '' : priceLabel(book, item.product, item.design, item.collection),
    action: item.status === 'available' ? 'Ask about this piece' : item.custom ? 'Order this design' : 'Explore the shop',
  }, Boolean(photo));
}

function renderDirectory(matches = shares) {
  const existing = directory.querySelector('.owner-share-results');
  existing.innerHTML = matches.length ? matches.slice(0, 18).map(item => `<article class="share-directory-item">
    ${shareTools(item)}<a class="text-link" href="${html(item.path)}" aria-label="Open ${html(item.name)}">Open listing</a></article>`).join('')
    : '<p>No matching artwork.</p>';
  directory.querySelector('[role="status"]').textContent = matches.length > 18 ? `Showing 18 of ${matches.length}. Search to find a specific piece or design.` : '';
  activateSharing(existing);
}

async function load() {
  const data = await galleryRequest(endpoint + '?offset=' + offset);
  items = data.listings;
  book = data.book;
  categories = data.categories;
  if (!shares) {
    shares = data.shares;
    directory.innerHTML = '<label>Find artwork to share <input type="search" placeholder="Name or design"></label><p role="status"></p><div class="owner-share-results"></div>';
    directory.querySelector('input').addEventListener('input', event => {
      const query = event.target.value.trim().toLowerCase();
      renderDirectory(shares.filter(item => (item.name + ' ' + item.description).toLowerCase().includes(query)));
    });
    renderDirectory(shares);
  }
  root.innerHTML = `<button class="button" type="button" data-edit="">Add Artwork</button>
    ${items.length ? `<ul class="owner-listing-list">${items.map(item => `<li>
      ${item.photos[0] ? `<img loading="lazy" src="/api/owner/listing-photo/${item.photos[0].id}" alt="${html(item.photos[0].alt)}">` : ''}
      <div><h3>${html(item.name)}</h3><p>${html(item.availability)} · ${html(stockTypes.find(([type]) => type === (item.stockType ?? stockFrom(item.category)))?.[1])}</p>
        <button class="button secondary" type="button" data-edit="${item.id}">Edit listing</button>
        ${item.status === 'draft' ? '' : ` <a class="text-link" href="${html(item.path)}">Open listing</a>
          ${shareListing(item)}`}</div></li>`).join('')}</ul>` : '<p>Listings you publish here will appear on the shop or gallery.</p>'}
    <div class="owner-paging">
    ${offset ? `<button class="button secondary" data-offset="${Math.max(0, offset - 30)}">Previous listings</button>` : ''}
    ${data.next != null ? `<button class="button secondary" data-offset="${data.next}">Next listings</button>` : ''}</div>`;
  activateSharing(root);
}

function showEditor(item) {
  const id = item?.id || '';
  const productCategories = categories.filter(category => category.slug !== bargainStock || item?.category === bargainStock);
  editor.innerHTML = `<section class="owner-block"><h2>${id ? 'Edit Artwork' : 'Add Artwork'}</h2>
    <form class="custom-form" id="listing-form">
      <input name="id" type="hidden" value="${id}"><input name="version" type="hidden" value="${item?.version || 0}">
      <div class="form-row">
        <label>Listing name <input name="name" required maxlength="100" value="${html(item?.name)}"></label>
        <label>Availability <select name="status">${options(statuses, item?.status || 'reference')}</select></label>
        <label>Product type <select name="product">${options(Object.entries(book.products).map(([key, value]) => [key, value.name]), item?.product || 'shirt')}</select></label>
        <label>Design <select name="design">${options(Object.entries(book.designs), item?.design || 'artist-choice')}</select></label>
        <label id="listing-option">Product option <select name="option"></select></label>
        <label>Shop category <select name="category">${options([['', 'Uncategorized'], ...productCategories.map(category => [category.slug, category.name])], item?.category || '')}</select></label>
        <label>Stock type <select name="stockType">${options(stockTypes, item?.stockType ?? stockFrom(item?.category))}</select></label>
        <label>Size on the finished piece <input name="listedSize" maxlength="90" value="${html(item?.size)}"></label>
        <label id="listing-price">Asking price (USD) <input name="price" type="number" inputmode="decimal" min="0.01" max="99999.99" step="0.01" value="${item?.priceMinor == null ? '' : (item.priceMinor / 100).toFixed(2)}"></label>
        <label id="listing-quantity">Available quantity <input name="quantity" type="number" min="1" max="999" value="${item?.quantity || 1}"></label>
      </div>
      <label>Description <textarea name="description" required maxlength="1600" rows="4">${html(item?.description)}</textarea></label>
      <label class="editor-toggle"><input name="custom" type="checkbox"${item?.custom !== false ? ' checked' : ''}> Offer a custom version of this design</label>
      <label class="editor-toggle"><input name="oneOfAKind" type="checkbox" value="true"${item?.oneOfAKind ? ' checked' : ''}> One-of-a-kind</label>
      <p class="form-help" id="shirt-order-rule">Shirts can be ordered as custom reproductions when One-of-a-kind is off.</p>
      ${item?.photos.length ? `<fieldset><legend>Listing photos</legend><p class="form-help">Uncheck a photo to remove it from the listing. The earliest kept photo appears first.</p>
      <div class="listing-photo-editor">${item.photos.map(photo => `<div><img src="/api/owner/listing-photo/${photo.id}" alt="${html(photo.alt)}">
        <label class="editor-toggle"><input name="keepPhoto" type="checkbox" value="${photo.id}" checked> Keep photo</label>
        ${item.status !== 'draft' ? shareListing(item, photo) : ''}</div>`).join('')}</div></fieldset>` : ''}
      <label>Add photographs <input name="files" type="file" accept="image/*,.heic,.heif" multiple></label>
      <p class="form-help">Add up to three at a time and keep up to six per listing. Photos are resized for the web.</p>
      <div id="listing-photo-alts"></div>
      <div class="storefront-actions"><button type="submit" class="button">Save Listing</button><button type="button" class="button secondary" id="cancel-listing">Close</button></div>
      <p class="form-status" role="status"></p>
    </form></section>`;
  activateSharing(editor);
  const form = editor.querySelector('form');
  const button = form.querySelector('[type="submit"]');
  const messages = form.querySelector('[role="status"]');
  const fields = form.elements;
  let editKey = crypto.randomUUID();
  const updateOptions = selected => {
    const available = book.products[fields.product.value]?.variants || [];
    fields.option.innerHTML = options([['', 'Use the usual option'], ...available.map(({ id, name }) => [id, name])], selected);
    fields.option.closest('label').hidden = !available.length;
  };
  const updateStatus = () => {
    const finished = fields.status.value === 'available';
    for (const el of [fields.price, fields.quantity]) {
      el.required = finished;
      el.closest('label').hidden = !finished;
    }
  };
  const updateOrdering = () => {
    const isShirt = reproducibleShirtTypes.includes(fields.product.value);
    fields.custom.closest('label').hidden = isShirt;
    fields.custom.disabled = isShirt || fields.oneOfAKind.checked;
    form.querySelector('#shirt-order-rule').hidden = !isShirt;
    fields.quantity.max = fields.oneOfAKind.checked ? '1' : '999';
  };
  updateOptions(item?.collection || '');
  updateStatus();
  updateOrdering();
  fields.product.addEventListener('change', () => { updateOptions(''); updateOrdering(); });
  fields.oneOfAKind.addEventListener('change', updateOrdering);
  fields.status.addEventListener('change', updateStatus);
  fields.files.addEventListener('change', () => {
    form.querySelector('#listing-photo-alts').innerHTML = [...fields.files.files].slice(0, 3).map((_, i) =>
      `<label>Describe photo ${i + 1} <input name="alt${i}" maxlength="200" placeholder="What does the photo show?"></label>`).join('');
  });
  form.addEventListener('change', () => { if (!button.disabled) editKey = crypto.randomUUID(); });
  document.querySelector('#cancel-listing').addEventListener('click', () => editor.replaceChildren());
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const selected = [...fields.files.files];
    if (selected.length > 3) { messages.textContent = 'Choose up to three photographs at a time.'; return; }
    button.disabled = true;
    messages.textContent = 'Preparing your listing…';
    try {
      const data = new FormData(form);
      data.set('oneOfAKind', String(form.elements.oneOfAKind.checked));
      data.delete('files');
      data.set('editKey', editKey);
      for (let index = 0; index < selected.length; index++) {
        const { full, social } = await preparedPhoto(selected[index], { forListing: true });
        data.set('photo' + index, full);
        data.set('social' + index, social);
      }
      const { listing } = await galleryRequest(endpoint, { method: 'POST', body: data });
      editor.replaceChildren();
      feedback.textContent = listing.status === 'draft' ? 'Draft saved.' : 'Listing saved. Its permanent link is ready to share.';
      const additions = listing.status === 'draft' ? '' : `<p><a class="text-link" href="${html(listing.path)}">View ${html(listing.name)}</a></p>${shareListing(listing)}`;
      editor.innerHTML = additions;
      activateSharing(editor);
      offset = 0;
      await load();
    } catch (error) { messages.textContent = error.message; }
    finally { button.disabled = false; }
  });
  editor.querySelector('h2').scrollIntoView({ block: 'start' });
  fields.name.focus({ preventScroll: true });
}

root.addEventListener('click', event => {
  const edit = event.target.closest('[data-edit]');
  if (edit) showEditor(items.find(item => item.id === edit.dataset.edit));
  const paging = event.target.closest('[data-offset]');
  if (paging) { offset = Number(paging.dataset.offset); load().catch(error => { feedback.textContent = error.message; }); }
});

const names = { fb: 'Facebook', ig: 'Instagram', tt: 'TikTok', messenger: 'Messenger', referral: 'Other sites', sms: 'Text',
  email: 'Email', direct: 'Direct / unknown', link: 'Link copied', caption: 'Caption copied', save: 'Photo saved', native: 'Device share', photo: 'Photo share' };

async function loadReport() {
  const { items } = await galleryRequest('/api/owner/shop-referrals');
  reporting.innerHTML = `<p class="form-help">Past 30 days. Visits and sharing actions are approximate. Referrals depend on what each app passes through.
    Confirmed receipts are shown for completed orders.</p>${items.length ? `<div class="referral-report"><table><thead><tr>
    ${['Listing', 'Channel', 'Visits', 'Shares', 'Inquiries', 'Completed', 'Confirmed receipts'].map(title => `<th scope="col">${title}</th>`).join('')}
    </tr></thead><tbody>${items.map(item => `<tr><th scope="row">${html(item.title)}</th><td>${html(names[item.channel] || item.channel)}</td>
      <td>${item.visits}</td><td>${item.shares}</td><td>${item.inquiries}</td><td>${item.completed}</td><td>${moneyUSD(item.confirmedCents)}</td></tr>`).join('')}</tbody></table></div>` :
    '<p>Referral activity will appear here as people visit, share, and order.</p>'}`;
}

load().then(() => { feedback.textContent = ''; }).catch(error => { feedback.textContent = error.message; });
loadReport().catch(error => { reporting.textContent = error.message; });

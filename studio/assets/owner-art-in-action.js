import { galleryRequest, startPhotoUpload, uploadGalleryPhoto } from './action-upload.js';

const route = '/api/owner/art-in-action';
const upload = document.querySelector('#action-owner-upload');
const status = document.querySelector('#action-owner-status');
const list = document.querySelector('#action-owner-list');
const state = document.querySelector('#action-owner-state');
const more = document.querySelector('#action-owner-more');
const collections = document.querySelector('#action-collections');
const archive = document.querySelector('#action-owner-archive');
const states = { pending: 'Pending Review', published: 'Published', hidden: 'Hidden' };
let next = null;
let generation = 0;
const escape = (value = '') => String(value).replace(/[&<>"']/g,
  character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

function reviewCard(photo) {
  const details = document.createElement('details');
  details.className = 'action-owner-photo';
  details.dataset.photoId = photo.id;
  const photoUrl = route + '/photos/' + photo.id;
  const title = photo.caption || photo.alt || 'Customer photograph';
  details.innerHTML = `<summary>
    <img src="${photoUrl}/thumb" loading="lazy" decoding="async" alt="${escape(photo.alt || 'Customer photo thumbnail')}">
    <span>${escape(title)} · ${states[photo.state]}</span>
    <span class="action-review-command">Review photo</span>
  </summary>
    <div class="owner-block">
      <div class="action-owner-images">
        <figure><img src="${photoUrl}/full" loading="lazy" decoding="async" alt="${escape(photo.alt || 'Full customer photograph')}">
          <figcaption>Enlarged photo</figcaption></figure>
        <figure><img src="${photoUrl}/thumb" loading="lazy" decoding="async" alt="${escape(photo.alt || 'Gallery thumbnail')}">
          <figcaption>Gallery thumbnail</figcaption></figure>
      </div>
      <p>${photo.consent_at ? `${photo.source === 'customer' ? 'Customer granted permission' : 'Owner verified permission'} on ${escape(new Date(photo.consent_at).toLocaleDateString())}.` : 'Publication permission awaiting verification.'}</p>
      ${photo.contact ? `<div class="owner-contact"><a class="text-link" href="mailto:${encodeURIComponent(photo.contact)}">${escape(photo.contact)}</a></div>` : ''}
      <form class="custom-form action-form">
        <label>Caption (optional) <input name="caption" maxlength="200" value="${escape(photo.caption)}"></label>
        <label>Describe the photo for someone who can’t see it <input name="alt" maxlength="200" value="${escape(photo.alt)}"></label>
        <label>Collection name (optional) <input name="group" list="action-collections" maxlength="80" value="${escape(photo.group_name)}"></label>
        <label>Gallery status <select name="state">${Object.entries(states).map(([value, label]) =>
          `<option value="${value}"${value === photo.state ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
        <label class="action-check"><input type="checkbox" name="featured"${photo.featured ? ' checked' : ''}><span>Feature on the homepage when published</span></label>
        <label class="action-check" data-permission hidden><input type="checkbox" name="permissionVerified"><span>I reviewed both sizes of the photo, verified that it shows my original artwork, and confirmed permission to publish from the photographer and everyone pictured or their parent or guardian.</span></label>
        <div class="storefront-actions">
          <button class="button" type="submit">Save photo</button>
          <button class="action-delete" type="button">Delete photo</button>
        </div>
        <p class="form-status" role="status"></p>
      </form>
    </div>`;
  const form = details.querySelector('form');
  const permit = form.querySelector('[data-permission]');
  const submit = form.querySelector('button[type="submit"]');
  const remove = form.querySelector('.action-delete');
  const feedback = form.querySelector('.form-status');

  function updateRequired() {
    const publish = form.elements.state.value === 'published';
    permit.hidden = !publish || photo.state === 'published';
    form.elements.permissionVerified.required = !permit.hidden;
    form.elements.alt.required = publish;
  }
  updateRequired();
  form.elements.state.addEventListener('change', updateRequired);
  async function save(data, message) {
    submit.disabled = remove.disabled = true;
    feedback.textContent = 'Saving photo…';
    try {
      await galleryRequest(photoUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, version: photo.version }),
      });
      await loadPage(true, message);
      status.tabIndex = -1;
      status.focus();
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      submit.disabled = remove.disabled = false;
    }
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    save({
      caption: data.get('caption'), alt: data.get('alt'), group: data.get('group'), state: data.get('state'),
      featured: data.has('featured'), permissionVerified: data.has('permissionVerified'),
    }, data.get('state') === 'published' ? 'Photo published.' : 'Photo saved.');
  });
  remove.addEventListener('click', () => {
    if (window.confirm('Permanently delete this photograph from My Art in Action?')) {
      save({ action: 'delete' }, 'Photo deleted.');
    }
  });
  return details;
}

async function loadPage(reset = false, message = '') {
  const request = ++generation;
  if (reset) {
    next = null;
    list.replaceChildren();
  }
  const params = new URLSearchParams({ state: state.value, ...(next ? { after: next } : {}) });
  status.textContent = 'Loading customer photos…';
  more.disabled = true;
  try {
    const data = await galleryRequest(route + '?' + params);
    if (request !== generation) return;
    collections.replaceChildren(...data.groups.map(group => new Option(group, group)));
    if (archive) updateArchive(data.archive);
    list.append(...data.photos.map(reviewCard));
    next = data.next;
    more.hidden = !next;
    status.textContent = [message, list.children.length ? '' : 'There are no photos in this view.'].filter(Boolean).join(' ');
  } catch (error) {
    if (request === generation) status.textContent = error.message;
  } finally {
    if (request === generation) more.disabled = false;
  }
}

function updateArchive(rows) {
  const statesByArchive = new Map(rows.map(row => [row.archiveId, row]));
  for (const card of archive.querySelectorAll('[data-archive-card]')) {
    const check = card.querySelector('input');
    const link = card.querySelector('[data-archive-manage]');
    const row = statesByArchive.get(check.value);
    check.disabled = Boolean(row);
    if (row) check.checked = false;
    link.hidden = !row;
    link.dataset.photoId = row?.id || '';
    link.setAttribute('aria-label', 'Manage ' + check.dataset.caption);
    card.querySelector('[data-archive-state]').textContent = row ? states[row.state] : 'Select photo';
  }
}

function initArchive() {
  const submit = archive.querySelector('button[type="submit"]');
  const select = archive.querySelector('[data-select-archive]');
  const feedback = archive.querySelector('.form-status');
  select.addEventListener('click', () => {
    for (const input of archive.querySelectorAll('input[name="archive"]:not(:disabled)')) input.checked = true;
  });
  archive.addEventListener('click', async event => {
    const link = event.target.closest('[data-archive-manage]');
    if (!link) return;
    event.preventDefault();
    try {
      const { photo } = await galleryRequest(route + '/photos/' + link.dataset.photoId);
      state.value = photo.state;
      await loadPage(true);
      let card = [...list.children].find(item => item.dataset.photoId === photo.id);
      if (!card) {
        card = reviewCard(photo);
        list.prepend(card);
      }
      card.open = true;
      card.querySelector('summary').focus();
    } catch (error) {
      feedback.textContent = error.message;
    }
  });
  archive.addEventListener('submit', async event => {
    event.preventDefault();
    const selected = [...archive.querySelectorAll('input[name="archive"]:checked:not(:disabled)')];
    if (!selected.length) {
      feedback.textContent = 'Select the photos you’d like to review.';
      return;
    }
    submit.disabled = select.disabled = true;
    let saved = 0;
    const failures = [];
    for (const input of selected) input.disabled = true;
    for (const [index, input] of selected.entries()) {
      feedback.textContent = `Adding photo ${index + 1} of ${selected.length}…`;
      try {
        const { src, caption, alt, group } = input.dataset;
        const response = await fetch(src);
        if (!response.ok) throw new Error('Photo couldn’t be loaded.');
        const blob = await response.blob();
        const fields = new FormData();
        fields.set('archiveId', input.value);
        fields.set('caption', caption);
        fields.set('alt', alt);
        fields.set('group', group);
        await uploadGalleryPhoto(route, new File([blob], 'archive.webp', { type: blob.type }), fields, crypto.randomUUID());
        input.checked = false;
        saved++;
      } catch (error) {
        failures.push(`${input.dataset.caption} — ${error.message}`);
      }
    }
    for (const input of selected) input.disabled = false;
    if (saved) {
      state.value = 'pending';
      await loadPage(true);
    }
    feedback.textContent = `${saved} of ${selected.length} added to Pending Review.${failures.length ? ' ' + failures.slice(0, 3).join(' ') : ''}`;
    submit.disabled = select.disabled = false;
  });
}

state.addEventListener('change', () => loadPage(true));
more.addEventListener('click', () => loadPage());
startPhotoUpload(upload, {
  url: route,
  limit: 30,
  success: count => count === 1 ? 'Photo uploaded to Pending Review.' : `${count} photos uploaded to Pending Review.`,
  afterUpload: () => {
    state.value = 'pending';
    return loadPage(true);
  },
});
if (archive) initArchive();
loadPage();

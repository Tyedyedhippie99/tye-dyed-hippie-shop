import { galleryRequest, startPhotoUpload } from './action-upload.js';

const route = '/api/owner/art-in-action';
const upload = document.querySelector('#action-owner-upload');
const status = document.querySelector('#action-owner-status');
const list = document.querySelector('#action-owner-list');
const state = document.querySelector('#action-owner-state');
const more = document.querySelector('#action-owner-more');
const collections = document.querySelector('#action-collections');
const states = { pending: 'Pending Review', published: 'Published', hidden: 'Hidden' };
let next = null;
let generation = 0;
const escape = (value = '') => String(value).replace(/[&<>"']/g,
  character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);

function reviewCard(photo) {
  const details = document.createElement('details');
  details.className = 'action-owner-photo';
  const photoUrl = route + '/photos/' + photo.id;
  const title = photo.caption || photo.alt || 'Customer photograph';
  details.innerHTML = `<summary>${escape(title)} · ${states[photo.state]}</summary>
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

state.addEventListener('change', () => loadPage(true));
more.addEventListener('click', () => loadPage());
startPhotoUpload(upload, {
  url: route,
  success: 'Photo uploaded to Pending Review.',
  afterUpload: () => {
    state.value = 'pending';
    return loadPage(true);
  },
});
loadPage();

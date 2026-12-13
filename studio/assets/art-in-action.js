import { galleryRequest, startPhotoUpload } from './action-upload.js?v=2';

const route = '/api/art-in-action';
const featured = document.querySelector('#action-featured');
const showcase = document.querySelector('#action-showcase');
const groups = document.querySelector('#action-gallery-groups');

function previewImage(photo) {
  const img = new Image(photo.width, photo.height);
  img.src = photo.thumb;
  img.alt = photo.alt;
  img.loading = 'lazy';
  img.decoding = 'async';
  return img;
}

async function showFeatured(container, useViewer) {
  const { photos, hiddenArchive = [] } = await galleryRequest(route + '?featured=1');
  const hidden = new Set(hiddenArchive);
  for (const item of document.querySelectorAll('[data-archive-photo]')) {
    if (hidden.has(item.dataset.archivePhoto)) item.remove();
  }
  for (const group of document.querySelectorAll('.action-archive .action-group')) {
    if (!group.querySelector('.action-photo')) group.remove();
  }
  if (!photos.length) {
    container.hidden = !container.children.length;
    return;
  }
  const alreadyFeatured = new Set(photos.map(photo => photo.archiveId));
  const samples = [...container.children].filter(item => !alreadyFeatured.has(item.dataset.archivePhoto));
  const approved = photos.map(photo => {
    const link = document.createElement('a');
    link.href = useViewer ? photo.full : '/my-art-in-action/#customer-photos';
    if (useViewer) {
      link.dataset.artPhoto = '';
      link.dataset.caption = photo.caption;
      link.setAttribute('aria-label', 'Enlarge photo — ' + photo.alt);
    }
    link.append(previewImage(photo));
    return link;
  });
  container.replaceChildren(...[...approved, ...samples].slice(0, useViewer ? 6 : 4));
  container.hidden = false;
}

function livePhoto(photo) {
  const figure = document.createElement('figure');
  figure.className = 'action-photo';
  const link = document.createElement('a');
  link.href = photo.full;
  link.dataset.artPhoto = '';
  link.dataset.caption = photo.caption;
  link.setAttribute('aria-label', 'Enlarge photo — ' + photo.alt);
  link.append(previewImage(photo));
  figure.append(link);
  if (photo.caption) {
    const caption = document.createElement('figcaption');
    caption.textContent = photo.caption;
    figure.append(caption);
  }
  return figure;
}

function startGallery() {
  const liveGroups = document.querySelector('#action-live-groups');
  const more = document.querySelector('#action-more');
  const status = document.querySelector('#action-gallery-status');
  const modal = document.querySelector('#action-viewer');
  const image = document.querySelector('#action-viewer-image');
  const caption = document.querySelector('#action-viewer-caption');
  const position = document.querySelector('#action-viewer-position');
  const nextButton = modal.querySelector('[data-viewer="next"]');
  const previousButton = modal.querySelector('[data-viewer="previous"]');
  const groupGrids = new Map();
  let next = '';
  let loading;
  let current;
  let opener;
  let gesture;
  const links = () => [...groups.querySelectorAll('a[data-art-photo]')];

  function append(photos) {
    for (const photo of photos) {
      if (!groupGrids.has(photo.groupKey)) {
        const section = document.createElement('section');
        section.className = 'action-group';
        const heading = document.createElement('h3');
        heading.textContent = photo.group || 'More Happy Hippies';
        const grid = document.createElement('div');
        grid.className = 'action-photo-grid';
        section.append(heading, grid);
        liveGroups.append(section);
        groupGrids.set(photo.groupKey, grid);
      }
      groupGrids.get(photo.groupKey).append(livePhoto(photo));
    }
  }

  function show(link) {
    const items = links();
    current = link;
    image.alt = link.querySelector('img').alt;
    image.src = link.href;
    caption.textContent = link.dataset.caption;
    position.textContent = next ? `Photo ${items.indexOf(link) + 1}` : `Photo ${items.indexOf(link) + 1} of ${items.length}`;
    previousButton.disabled = items[0] === link;
    nextButton.disabled = !next && items.at(-1) === link;
  }

  function load() {
    if (loading || next === null) return loading;
    more.disabled = true;
    const query = next ? '?' + new URLSearchParams({ after: next }) : '';
    loading = galleryRequest(route + query).then(data => {
      append(data.photos);
      next = data.next;
      more.hidden = !next;
      more.textContent = 'See more photos';
      status.textContent = links().length ? '' : 'I’ll share customer photos here as they’re approved.';
      if (modal.open && current) {
        const items = links();
        position.textContent = next ? `Photo ${items.indexOf(current) + 1}` : `Photo ${items.indexOf(current) + 1} of ${items.length}`;
        nextButton.disabled = !next && items.at(-1) === current;
      }
    }).catch(() => {
      status.textContent = 'More photos couldn’t load. Try again in a moment.';
      more.hidden = false;
      more.textContent = 'Try loading photos again';
    }).finally(() => {
      loading = null;
      more.disabled = false;
    });
    return loading;
  }

  async function move(change) {
    const from = current;
    let items = links();
    let index = items.indexOf(from) + change;
    if (index === items.length && next) {
      await load();
      if (!modal.open || from !== current) return;
      items = links();
      index = items.indexOf(from) + change;
    }
    if (items[index]) show(items[index]);
  }

  groups.addEventListener('click', event => {
    const link = event.target.closest('a[data-art-photo]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    opener = link;
    show(link);
    modal.showModal();
    modal.querySelector('[data-viewer="close"]').focus();
  });
  modal.querySelector('[data-viewer="close"]').addEventListener('click', () => modal.close());
  nextButton.addEventListener('click', () => move(1));
  previousButton.addEventListener('click', () => move(-1));
  modal.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowRight' ? 1 : -1);
  });
  modal.addEventListener('close', () => {
    image.removeAttribute('src');
    opener?.focus();
  });
  const swipeArea = image.closest('figure');
  swipeArea.addEventListener('touchstart', event => {
    gesture = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  swipeArea.addEventListener('touchcancel', () => { gesture = null; });
  swipeArea.addEventListener('touchend', event => {
    if (!gesture || !event.changedTouches.length || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - gesture.clientX;
    const dy = event.changedTouches[0].clientY - gesture.clientY;
    gesture = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > 1.45 * Math.abs(dy)) move(dx < 0 ? 1 : -1);
  }, { passive: true });

  more.addEventListener('click', load);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && next) load();
    }, { rootMargin: '260px' }).observe(more);
  }
  load();
}

async function prepareSubmission() {
  const form = document.querySelector('#action-submission');
  const status = document.querySelector('#action-submission-status');
  try {
    const { enabled, siteKey } = await galleryRequest(route + '/config');
    if (!enabled) {
      status.textContent = 'I’ll open photo submissions when the shop is ready.';
      return;
    }
    status.textContent = '';
    await startPhotoUpload(form, {
      url: route + '/submissions', siteKey,
      success: 'Thanks for sending me your photo! I’ll review it before it appears in the gallery.',
    });
  } catch {
    status.textContent = 'Photo submissions couldn’t load. Refresh this page to try again.';
  }
}

if (featured) showFeatured(featured, false).catch(() => {});
if (showcase) showFeatured(showcase, true).catch(() => {});
if (groups) {
  startGallery();
  prepareSubmission();
}

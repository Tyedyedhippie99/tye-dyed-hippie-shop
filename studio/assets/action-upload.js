import { socialArtSize, socialBackground, socialHeight, socialWidth } from './social-preview.js';

export async function galleryRequest(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
  return data;
}

async function openPhoto(file) {
  try {
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    } catch {
      throw new Error('This photo could not be opened on this device. Save it as a JPEG and try again.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

async function jpegCopy(image, sizes, limit, filename) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { alpha: false });
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  for (const [edge, quality] of sizes) {
    const factor = Math.min(1, edge / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * factor));
    canvas.height = Math.max(1, Math.round(height * factor));
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (blob?.type === 'image/jpeg' && blob.size <= limit) return new File([blob], filename, { type: blob.type });
  }
  throw new Error('This photo is too large. Choose a smaller copy and try again.');
}

async function paddedListingPhoto(image) {
  const canvas = document.createElement('canvas');
  canvas.width = socialWidth;
  canvas.height = socialHeight;
  const ctx = canvas.getContext('2d', { alpha: false });
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const scale = Math.min(1, socialArtSize / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  ctx.fillStyle = socialBackground;
  ctx.fillRect(0, 0, socialWidth, socialHeight);
  ctx.drawImage(image, Math.floor((socialWidth - w) / 2), Math.floor((socialHeight - h) / 2), w, h);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .90));
  if (!blob || blob.type !== 'image/jpeg' || blob.size > 450_000) throw new Error('The sharing preview couldn’t be prepared.');
  return new File([blob], 'social-preview.jpg', { type: blob.type });
}

export async function preparedPhoto(file, { forListing = false } = {}) {
  if (!file?.size) throw new Error('Choose a photo to upload.');
  if (file.size > 25_000_000) throw new Error('Choose a photo smaller than 25 MB.');
  const image = await openPhoto(file);
  try {
    const full = await jpegCopy(image, [[1600, .86], [1350, .78], [1000, .68]], 550_000, 'photo.jpg');
    if (forListing) return { full, social: await paddedListingPhoto(image) };
    const thumbnail = await jpegCopy(image, [[480, .76], [400, .66]], 100_000, 'thumbnail.jpg');
    return { full, thumbnail };
  } finally {
    image.close?.();
  }
}

export async function uploadGalleryPhoto(url, file, fields, key) {
  const { full, thumbnail } = await preparedPhoto(file);
  fields.set('image', full);
  fields.set('thumbnail', thumbnail);
  fields.set('requestKey', key);
  return galleryRequest(url, { method: 'POST', body: fields });
}

const challengeLoadError = 'The security check couldn’t load. Refresh the page or open this link in Safari or Chrome.';

function loadChallenge(siteKey) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=renderGalleryChallenge';
    script.async = true;
    const timer = setTimeout(fail, 12000);
    function cleanUp() {
      clearTimeout(timer);
      delete window.renderGalleryChallenge;
    }
    function fail() {
      cleanUp();
      script.remove();
      reject(new Error(challengeLoadError));
    }
    window.renderGalleryChallenge = () => {
      try {
        const width = document.querySelector('#action-challenge').clientWidth;
        const widget = window.turnstile.render('#action-challenge', {
          sitekey: siteKey, action: 'gallery_photo', size: width < 300 ? 'compact' : 'flexible',
        });
        if (!widget) {
          fail();
          return;
        }
        cleanUp();
        resolve(widget);
      } catch {
        fail();
      }
    };
    script.onerror = fail;
    document.head.append(script);
  });
}

export async function startPhotoUpload(form, { url, siteKey, success, afterUpload, limit = 1 }) {
  const status = form.querySelector('.form-status');
  const submit = form.querySelector('button[type="submit"]');
  let widget = null;
  submit.disabled = Boolean(siteKey);
  let keys = [];
  const saved = new Set();
  const resetSelection = () => {
    keys = [];
    saved.clear();
  };
  form.addEventListener('change', event => {
    if (!submit.disabled && (limit === 1 || event.target.name === 'file')) resetSelection();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (widget !== null && !window.turnstile.getResponse(widget)) {
      status.textContent = 'Complete the security check before sending your photo.';
      return;
    }
    const fields = new FormData(form);
    const files = fields.getAll('file').filter(file => file.size);
    fields.delete('file');
    if (!files.length || files.length > limit) {
      status.textContent = limit === 1 ? 'Choose a photo to upload.' : `Choose up to ${limit} photos at a time.`;
      return;
    }
    if (!keys.length) keys = files.map(() => crypto.randomUUID());
    const failures = [];
    const fileInput = form.elements.file;
    submit.disabled = fileInput.disabled = true;
    try {
      for (const [index, file] of files.entries()) {
        if (saved.has(index)) continue;
        status.textContent = files.length > 1 ? `Saving photo ${index + 1} of ${files.length}…` : 'Saving your photo…';
        try {
          await uploadGalleryPhoto(url, file, fields, keys[index]);
          saved.add(index);
        } catch (error) {
          failures.push(limit === 1 ? error.message : `${file.name} — ${error.message}`);
        }
      }
      if (saved.size) await afterUpload?.();
      if (failures.length) {
        const brief = failures.slice(0, 3).join(' ');
        status.textContent = limit === 1 ? brief : `${saved.size} of ${files.length} saved. ${brief} You can retry the remaining photos.`;
      } else {
        status.textContent = typeof success === 'function' ? success(files.length) : success;
        form.reset();
        resetSelection();
      }
    } catch (error) {
      status.textContent = error.message;
    } finally {
      if (widget !== null) window.turnstile.reset(widget);
      submit.disabled = fileInput.disabled = false;
    }
  });
  form.hidden = false;
  if (siteKey) {
    status.textContent = 'Loading the security check…';
    try {
      widget = await loadChallenge(siteKey);
      status.textContent = '';
      submit.disabled = false;
    } catch (error) {
      status.textContent = error.message;
    }
  }
}

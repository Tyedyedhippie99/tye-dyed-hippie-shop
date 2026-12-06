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

async function preparedPhoto(file) {
  if (!file?.size) throw new Error('Choose a photo to upload.');
  if (file.size > 25_000_000) throw new Error('Choose a photo smaller than 25 MB.');
  const image = await openPhoto(file);
  try {
    const full = await jpegCopy(image, [[1600, .86], [1350, .78], [1000, .68]], 550_000, 'photo.jpg');
    const thumbnail = await jpegCopy(image, [[480, .76], [400, .66]], 100_000, 'thumbnail.jpg');
    return { full, thumbnail };
  } finally {
    image.close?.();
  }
}

function loadChallenge(siteKey) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => window.turnstile.ready(() => {
      resolve(window.turnstile.render('#action-challenge', { sitekey: siteKey, action: 'gallery_photo' }));
    });
    script.onerror = () => reject(new Error('The spam check could not load. Refresh the page to try again.'));
    document.head.append(script);
  });
}

export async function startPhotoUpload(form, { url, siteKey, success, afterUpload }) {
  const widget = siteKey ? await loadChallenge(siteKey) : null;
  const status = form.querySelector('.form-status');
  const submit = form.querySelector('button[type="submit"]');
  let key = crypto.randomUUID();
  form.addEventListener('change', () => { if (!submit.disabled) key = crypto.randomUUID(); });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = 'Preparing your photo…';
    try {
      const body = new FormData(form);
      const { full, thumbnail } = await preparedPhoto(body.get('file'));
      body.delete('file');
      body.set('image', full);
      body.set('thumbnail', thumbnail);
      body.set('requestKey', key);
      status.textContent = 'Saving your photo…';
      await galleryRequest(url, { method: 'POST', body });
      form.reset();
      key = crypto.randomUUID();
      status.textContent = success;
      await afterUpload?.();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      if (widget !== null) window.turnstile.reset(widget);
      submit.disabled = false;
    }
  });
  form.hidden = false;
}

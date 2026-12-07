import { checkTurnstile } from './access.js';
import { emailPattern, json, limitedRequest, privateHeaders, readForm, RequestError, requireInput, value } from './request.js';

const publicRoute = '/api/art-in-action';
const ownerRoute = '/api/owner/art-in-action';
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const archiveIdPattern = /^gallery-(?:add-)?\d{3}$/;
const states = ['pending', 'published', 'hidden'];
const pageSize = 24;
const consentVersion = 1;
const ownerFields = `id, created_at, source, contact, consent_at, consent_version,
  state, caption, alt, group_name, featured, version`;

function submissionsOpen(env, demo) {
  return Boolean(env.ORDERS_DB && (demo || (env.GALLERY_SUBMISSIONS_ENABLED === 'true' &&
    env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY && env.SITE_ORIGIN?.startsWith('https://') &&
    env.ACCESS_ISSUER && env.ACCESS_AUDIENCE && env.ACCESS_OWNER_EMAIL)));
}

// Retain JPEG image segments and remove comments, EXIF, GPS, profiles, and other application metadata.
function galleryJpeg(buffer, maxEdge) {
  const bytes = new Uint8Array(buffer);
  const invalid = 'Please upload a readable photograph.';
  requireInput(bytes[0] === 0xff && bytes[1] === 0xd8, invalid);
  const chunks = [bytes.subarray(0, 2)];
  let offset = 2;
  let width, height;
  let scanned = false;

  while (offset < bytes.length) {
    const start = offset;
    requireInput(bytes[offset++] === 0xff, invalid);
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd9) {
      requireInput(scanned && width && height && offset === bytes.length, invalid);
      chunks.push(bytes.subarray(start, offset));
      const image = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0));
      let position = 0;
      for (const chunk of chunks) {
        image.set(chunk, position);
        position += chunk.length;
      }
      return { data: image.buffer, width, height };
    }
    const end = offset + (bytes[offset] * 256 + bytes[offset + 1]);
    requireInput(end >= offset + 2 && end <= bytes.length, invalid);
    if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) {
      offset = end;
      continue;
    }
    requireInput([0xc0, 0xc1, 0xc2, 0xc4, 0xdb, 0xdd, 0xda].includes(marker), invalid);
    if (marker >= 0xc0 && marker <= 0xc2) {
      requireInput(!width && end >= offset + 8 && bytes[offset + 2] === 8, invalid);
      height = bytes[offset + 3] * 256 + bytes[offset + 4];
      width = bytes[offset + 5] * 256 + bytes[offset + 6];
      requireInput(width > 0 && height > 0 && Math.max(width, height) <= maxEdge, invalid);
    }
    offset = end;
    if (marker === 0xda) {
      requireInput(width && height, invalid);
      scanned = true;
      while (offset < bytes.length) {
        const next = bytes.indexOf(0xff, offset);
        requireInput(next >= 0, invalid);
        offset = next + 1;
        while (bytes[offset] === 0xff) offset++;
        const code = bytes[offset];
        if (code === 0 || (code >= 0xd0 && code <= 0xd7)) {
          offset++;
          continue;
        }
        offset = next;
        break;
      }
      requireInput(offset > end, invalid);
    }
    chunks.push(bytes.subarray(start, offset));
  }
  requireInput(false, invalid);
}

export async function photoField(form, key, limit, maxEdge) {
  const file = form.get(key);
  requireInput(file instanceof File && file.size && file.type === 'image/jpeg', 'Choose a photo to upload.');
  requireInput(file.size <= limit, 'That photo is too large. Try another copy.', 413);
  return galleryJpeg(await file.arrayBuffer(), maxEdge);
}

function edits(input) {
  const groupName = value(input, 'group', 'collection name', 80, false);
  const groupKey = groupName.normalize('NFKC').toLowerCase();
  requireInput(groupKey.length <= 240, 'Use a shorter collection name.');
  return {
    caption: value(input, 'caption', 'caption', 200, false),
    alt: value(input, 'alt', 'photo description', 200, false),
    groupName,
    groupKey,
  };
}

async function saveUpload(request, env, owner, demo) {
  requireInput(owner || submissionsOpen(env, demo), 'Photo submissions aren’t open yet.', 503);
  const form = await readForm(request, 680_000, 'Submit the photo upload form.');
  const archiveId = owner ? value(form, 'archiveId', 'archive photo', 32, false) : '';
  requireInput(!archiveId || (demo && archiveIdPattern.test(archiveId)), 'Choose a photo from the private archive.');
  const key = archiveId ? 'archive:' + archiveId : value(form, 'requestKey', 'request key', 36);
  requireInput((archiveId || uuid.test(key)) && !form.get('companyWebsite'), 'Refresh the form and try again.');
  const source = owner ? 'owner' : 'customer';
  const db = env.ORDERS_DB;
  const find = () => db.prepare('SELECT id FROM action_photos WHERE request_key = ? AND source = ?').bind(key, source).first();
  const existing = await find();
  if (existing) return json({ id: existing.id });

  const email = owner ? '' : value(form, 'email', 'email address', 254);
  if (!owner) {
    requireInput(emailPattern.test(email), 'Enter a valid email address.');
    requireInput(form.get('permission') === 'yes', 'Confirm permission to share this photograph.');
    const token = form.get('cf-turnstile-response');
    requireInput(demo || (typeof token === 'string' && await checkTurnstile(token, env, env.SITE_ORIGIN, undefined, 'gallery_photo')),
      'Please complete the spam check and try again.');
  }
  const [full, thumb] = await Promise.all([
    photoField(form, 'image', 550_000, 1600), photoField(form, 'thumbnail', 100_000, 480),
  ]);
  const { caption, alt, groupName, groupKey } = edits(form);
  const now = Date.now();
  const id = crypto.randomUUID();
  await db.prepare(`INSERT INTO action_photos
    (id, request_key, created_at, source, contact, consent_at, consent_version, caption, alt, group_name, group_key, width, height, thumbnail, image)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(request_key) DO NOTHING`)
    .bind(id, key, now, source, email, owner ? null : now, owner ? null : consentVersion, caption, alt,
      owner ? groupName : '', owner ? groupKey : '', full.width, full.height, thumb.data, full.data).run();
  const saved = await find();
  requireInput(saved, 'That upload could not be saved. Please try again.', 409);
  return json({ id: saved.id }, saved.id === id ? 201 : 200);
}

function publicPhoto(row, demo) {
  return {
    id: row.id, caption: row.caption, alt: row.alt, group: row.group_name, groupKey: row.group_key,
    width: row.width, height: row.height,
    thumb: `${publicRoute}/photos/${row.id}/thumb`, full: `${publicRoute}/photos/${row.id}/full`,
    ...(demo && row.request_key?.startsWith('archive:') ? { archiveId: row.request_key.slice(8) } : {}),
  };
}

function cursor(params, owner) {
  const after = params.get('after');
  if (after === null) return null;
  const split = after.lastIndexOf(',');
  const key = after.slice(0, split);
  const id = after.slice(split + 1);
  requireInput(split >= 0 && uuid.test(id) && (owner ? /^\d{1,15}$/.test(key) : key.length <= 240), 'Invalid gallery page.');
  return [owner ? Number(key) : key, id];
}

async function publicList(db, params, demo) {
  if (!db) return json({ photos: [], next: null });
  const fields = 'id, caption, alt, group_name, group_key, width, height';
  if (params.get('featured') === '1') {
    const { results } = await db.prepare(`SELECT ${fields}${demo ? ', request_key' : ''} FROM action_photos WHERE state = 'published'
      ORDER BY featured DESC, created_at DESC, id DESC LIMIT 6`).all();
    const hidden = demo ? await db.prepare(`SELECT substr(request_key, 9) AS id FROM action_photos
      WHERE state = 'hidden' AND request_key GLOB 'archive:*'`).all() : null;
    return json({ photos: results.map(row => publicPhoto(row, demo)),
      ...(hidden ? { hiddenArchive: hidden.results.map(row => row.id) } : {}) });
  }
  const after = cursor(params, false) || ['', ''];
  const { results } = await db.prepare(`SELECT ${fields} FROM action_photos WHERE state = 'published'
    AND (group_key, id) > (?, ?) ORDER BY group_key, id LIMIT ?`).bind(...after, pageSize + 1).all();
  const page = results.slice(0, pageSize);
  const last = page.at(-1);
  return json({ photos: page.map(row => publicPhoto(row, false)), next: results.length > pageSize ? `${last.group_key},${last.id}` : null });
}

async function ownerList(db, params, demo) {
  const state = params.get('state') || 'pending';
  requireInput(states.includes(state), 'Choose a gallery status.');
  const after = cursor(params, true) || [Date.now() + 1, ''];
  const { results } = await db.prepare(`SELECT ${ownerFields} FROM action_photos
    WHERE state = ? AND (created_at, id) < (?, ?) ORDER BY created_at DESC, id DESC LIMIT ?`)
    .bind(state, ...after, pageSize + 1).all();
  const page = results.slice(0, pageSize);
  const last = page.at(-1);
  const { results: groups } = await db.prepare(`SELECT DISTINCT group_name FROM action_photos
    WHERE group_name != '' ORDER BY group_name LIMIT 200`).all();
  const archive = demo ? await db.prepare(`SELECT substr(request_key, 9) AS archiveId, id, state FROM action_photos
    WHERE request_key GLOB 'archive:*'`).all() : null;
  return json({ photos: page, groups: groups.map(row => row.group_name), archive: archive?.results || [],
    next: results.length > pageSize ? `${last.created_at},${last.id}` : null });
}

async function image(db, id, variant, owner, method) {
  requireInput(db, 'Photo not found.', 404);
  const column = variant === 'thumb' ? 'thumbnail' : 'image';
  const row = await db.prepare(`SELECT ${column} AS bytes FROM action_photos WHERE id = ?
    ${owner ? '' : "AND state = 'published'"}`).bind(id).first();
  requireInput(row, 'Photo not found.', 404);
  return new Response(method === 'HEAD' ? null : new Uint8Array(row.bytes), { headers: {
    ...privateHeaders, 'Content-Type': 'image/jpeg', 'Content-Disposition': 'inline',
  } });
}

async function editPhoto(request, db, id) {
  requireInput(request.headers.get('Content-Type')?.startsWith('application/json'), 'Submit the photo review form.');
  let input;
  try {
    input = await (await limitedRequest(request, 8192)).json();
  } catch (error) {
    if (error instanceof RequestError) throw error;
    requireInput(false, 'Invalid photo review.');
  }
  requireInput(input && typeof input === 'object' && Number.isInteger(input.version), 'Refresh this photo before editing.');
  const row = await db.prepare('SELECT version, state, consent_at, consent_version FROM action_photos WHERE id = ?').bind(id).first();
  requireInput(row, 'Photo not found.', 404);
  requireInput(row.version === input.version, 'This photo changed. Refresh it before saving.', 409);
  if (input.action === 'delete') {
    const removed = await db.prepare('DELETE FROM action_photos WHERE id = ? AND version = ? RETURNING id').bind(id, row.version).first();
    requireInput(removed, 'This photo changed. Refresh it before deleting.', 409);
    return json({ ok: true });
  }
  requireInput(states.includes(input.state), 'Choose a gallery status.');
  const { caption, alt, groupName, groupKey } = edits(input);
  const publish = input.state === 'published';
  requireInput(!publish || alt, 'Describe the image before publishing it.');
  requireInput(!publish || row.state === 'published' || input.permissionVerified === true,
    'Verify that the photo shows authentic artwork and that everyone pictured has given permission.');
  const consent = row.consent_at ?? (publish ? Date.now() : null);
  const version = row.consent_version ?? (publish ? consentVersion : null);
  const edited = await db.prepare(`UPDATE action_photos SET state = ?, caption = ?, alt = ?, group_name = ?, group_key = ?,
    featured = ?, consent_at = ?, consent_version = ?, version = version + 1 WHERE id = ? AND version = ? RETURNING id`)
    .bind(input.state, caption, alt, groupName, groupKey, Number(input.featured === true), consent, version, id, row.version).first();
  requireInput(edited, 'This photo changed. Refresh it before saving.', 409);
  return json({ ok: true });
}

export async function handleArtInAction(request, env, pathname, services) {
  const { method } = request;
  const db = env.ORDERS_DB;
  const params = new URL(request.url).searchParams;
  const owner = pathname === ownerRoute || pathname.startsWith(ownerRoute + '/');
  const endpoint = pathname.slice((owner ? ownerRoute : publicRoute).length);
  if (owner) requireInput(db, 'Gallery storage is not configured.', 503);
  if (!owner && endpoint === '/config' && method === 'GET') {
    return json({ enabled: submissionsOpen(env, services.demo), siteKey: services.demo ? null : env.TURNSTILE_SITE_KEY || null });
  }
  if (!endpoint && method === 'GET') return owner ? ownerList(db, params, services.demo) : publicList(db, params, services.demo);
  if (method === 'POST' && (owner ? !endpoint : endpoint === '/submissions')) {
    return saveUpload(request, env, owner, services.demo);
  }
  const [empty, resource, id, variant, extra] = endpoint.split('/');
  if (empty === '' && resource === 'photos' && uuid.test(id || '') && extra === undefined) {
    if ((method === 'GET' || method === 'HEAD') && ['thumb', 'full'].includes(variant)) {
      return image(db, id, variant, owner, method);
    }
    if (owner && method === 'GET' && variant === undefined) {
      const photo = await db.prepare(`SELECT ${ownerFields} FROM action_photos WHERE id = ?`).bind(id).first();
      requireInput(photo, 'Photo not found.', 404);
      return json({ photo });
    }
    if (owner && method === 'POST' && variant === undefined) return editPhoto(request, db, id);
  }
  return json({ error: 'Gallery page not found.' }, 404);
}

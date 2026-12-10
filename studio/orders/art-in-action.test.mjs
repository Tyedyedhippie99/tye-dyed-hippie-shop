import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { handleOrderRequest } from './api.js';
import { previewDatabase } from './preview-db.mjs';
import { startPhotoUpload } from '../assets/action-upload.js';

const origin = 'https://shop.example.test';
const gallery = '/api/art-in-action';
const owner = '/api/owner/art-in-action';
const sampleJpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAsICAoIBwsKCQoNDAsNERwSEQ8PESIZGhQcKSQrKigkJyctMkA3LTA9MCcnOEw5PUNFSElIKzZPVU5GVEBHSEX/2wBDAQwNDREPESESEiFFLicuRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUVFRUX/wAARCAAYABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAAAAUG/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AmwGxUQAH/9k=', 'base64');
const privateTag = Buffer.from('Exif\0\0Private location');
const tagged = Buffer.concat([sampleJpeg.subarray(0, 2),
  Buffer.from([0xff, 0xe1, 0, privateTag.length + 2]), privateTag, sampleJpeg.subarray(2)]);

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), 'tye-gallery-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const { database } = previewDatabase(directory);
  const env = { ORDERS_DB: database, SITE_ORIGIN: origin };
  const services = { demo: true, owner: () => true };
  return {
    database,
    request(path, method = 'GET', body, app = services, requestOrigin = origin) {
      const headers = { Origin: requestOrigin };
      if (body && !(body instanceof FormData)) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(body);
      }
      return handleOrderRequest(new Request(origin + path, { method, headers, body }), env, {}, app);
    },
  };
}

function upload(key, permission = true, bytes = tagged) {
  const body = new FormData();
  body.set('requestKey', key);
  body.set('email', 'happy-hippie@example.test');
  body.set('caption', 'Matching rainbow shirts');
  body.set('alt', 'Two people in matching rainbow shirts.');
  if (permission) body.set('permission', 'yes');
  for (const name of ['image', 'thumbnail']) {
    body.set(name, new File([bytes], name + '.jpg', { type: 'image/jpeg' }));
  }
  return body;
}

test('photo publication requires permission and owner review and unpublishing blocks both image URLs', async t => {
  const { request } = await fixture(t);
  const key = crypto.randomUUID();
  assert.equal((await request(gallery + '/submissions', 'POST', upload(key, false))).status, 400);
  assert.equal((await request(gallery + '/submissions', 'POST', upload(key, true, Buffer.from('invalid')))).status, 400);
  assert.equal((await request(gallery + '/submissions', 'POST', upload(key), {}, 'https://another.example')).status, 403);
  assert.equal((await request(gallery + '/submissions', 'POST', upload(key), {})).status, 503);
  assert.equal((await request(owner, 'GET', undefined, {})).status, 403);
  const submitted = await request(gallery + '/submissions', 'POST', upload(key));
  assert.equal(submitted.status, 201, await submitted.clone().text());
  const { id } = await submitted.json();
  const repeated = await request(gallery + '/submissions', 'POST', upload(key));
  assert.equal(repeated.status, 200);
  assert.equal((await repeated.json()).id, id);

  const edit = owner + '/photos/' + id;
  const full = gallery + '/photos/' + id + '/full';
  const thumb = gallery + '/photos/' + id + '/thumb';
  assert.equal((await request(full)).status, 404);
  assert.equal((await request(thumb)).status, 404);
  assert.equal((await request(edit + '/full', 'GET', undefined, {})).status, 403);
  const pending = (await (await request(owner)).json()).photos[0];
  assert.equal(pending.id, id);
  assert.equal(pending.state, 'pending');
  assert.equal(pending.contact, 'happy-hippie@example.test');
  assert.equal(pending.consent_version, 1);
  assert.ok(pending.consent_at);

  const update = { version: 1, state: 'published', alt: 'Two people wearing rainbow shirts.', group: 'Rainbow Family', featured: true };
  assert.equal((await request(edit, 'POST', update)).status, 400);
  assert.equal((await request(edit, 'POST', { ...update, alt: '', permissionVerified: true })).status, 400);
  assert.equal((await request(edit, 'POST', { ...update, permissionVerified: true })).status, 200);
  const featured = (await (await request(gallery + '?featured=1')).json()).photos[0];
  assert.deepEqual(featured, {
    id, caption: '', alt: update.alt, group: update.group, groupKey: 'rainbow family', width: 16, height: 24, thumb, full,
  });
  for (const path of [full, thumb]) {
    const published = await request(path);
    assert.equal(published.headers.get('Content-Type'), 'image/jpeg');
    assert.match(published.headers.get('Cache-Control'), /no-store/);
    const bytes = Buffer.from(await published.arrayBuffer());
    assert.equal(bytes.includes(privateTag), false);
    assert.equal(bytes.subarray(-2).toString('hex'), 'ffd9');
  }
  assert.equal((await request(edit, 'POST', update)).status, 409);
  assert.equal((await request(edit, 'POST', { ...update, version: 2, state: 'hidden' })).status, 200);
  assert.equal((await request(full)).status, 404);
  assert.equal((await request(thumb, 'HEAD')).status, 404);
  assert.equal((await request(edit + '/full')).status, 200);
  assert.equal((await request(edit, 'POST', { version: 3, action: 'delete' })).status, 200);
  assert.equal((await request(edit + '/full')).status, 404);
});

test('owners can upload a draft and grouped listing pages retain every photo', async t => {
  const { request, database } = await fixture(t);
  const response = await request(owner, 'POST', upload(crypto.randomUUID(), false));
  assert.equal(response.status, 201, await response.clone().text());
  const { id } = await response.json();
  const { photos: [draft] } = await (await request(owner)).json();
  assert.equal(draft.id, id);
  assert.equal(draft.source, 'owner');
  assert.equal(draft.consent_at, null);

  for (let index = 0; index < 241; index++) {
    const id = `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
    const name = index < 123 ? 'Matching Hearts' : 'Mountain Adventures';
    await database.prepare(`INSERT INTO action_photos
      (id, request_key, created_at, source, state, consent_at, alt, group_name, group_key, width, height, image, thumbnail)
      VALUES (?, ?, 123, 'owner', 'published', 123, 'A TYE DYED shirt', ?, ?, 16, 24, ?, ?)`)
      .bind(id, crypto.randomUUID(), name, name.toLowerCase(), sampleJpeg, sampleJpeg).run();
  }
  const all = [];
  const sizes = [];
  let after = null;
  do {
    const path = gallery + (after ? '?' + new URLSearchParams({ after }) : '');
    const result = await (await request(path)).json();
    all.push(...result.photos);
    sizes.push(result.photos.length);
    after = result.next;
  } while (after);
  assert.deepEqual(sizes, [...Array(10).fill(24), 1]);
  assert.equal(new Set(all.map(photo => photo.id)).size, 241);
  assert.equal(all.filter(photo => photo.group === 'Matching Hearts').length, 123);
});

test('an existing archive photo can be queued once and hidden from the preview', async t => {
  const { request } = await fixture(t);
  const archiveId = 'gallery-add-122';
  const queue = () => {
    const form = upload(crypto.randomUUID(), false);
    form.set('archiveId', archiveId);
    form.set('group', 'Two Hearts Become One');
    return request(owner, 'POST', form);
  };
  const initial = await queue();
  assert.equal(initial.status, 201);
  const { id } = await initial.json();
  assert.deepEqual(await (await queue()).json(), { id });
  const data = await (await request(owner)).json();
  assert.deepEqual(data.archive, [{ archiveId, id, state: 'pending' }]);
  assert.equal(data.photos[0].group_name, 'Two Hearts Become One');
  const detail = owner + '/photos/' + id;
  assert.equal((await request(detail, 'GET', undefined, {})).status, 403);
  assert.equal((await (await request(detail)).json()).photo.id, id);
  assert.equal((await request(detail, 'POST', { version: 1, state: 'hidden' })).status, 200);
  const featured = await (await request(gallery + '?featured=1')).json();
  assert.deepEqual(featured, { photos: [], hiddenArchive: [archiveId] });
  assert.deepEqual(await (await request(gallery + '?featured=1', 'GET', undefined, {})).json(), { photos: [] });
});


test('the public upload uses the explicit async challenge callback and keeps the form visible on failure', async t => {
  const original = { document: globalThis.document, window: globalThis.window };
  t.after(() => Object.assign(globalThis, original));
  const status = { textContent: '' };
  const submit = { disabled: false };
  const form = {
    hidden: true,
    querySelector: selector => selector === '.form-status' ? status : submit,
    addEventListener() {},
  };
  let script;
  globalThis.document = {
    createElement: () => ({ remove() {} }),
    querySelector: () => ({ clientWidth: 260 }),
    head: { append: element => { script = element; } },
  };
  let renderOptions;
  globalThis.window = {
    turnstile: {
      ready: () => assert.fail('Async Turnstile cannot use ready()'),
      render: (_target, options) => { renderOptions = options; return 'widget'; },
    },
  };
  const setup = { url: '/upload', siteKey: 'fixture-key', success: 'Saved' };
  const pending = startPhotoUpload(form, setup);
  assert.equal(form.hidden, false);
  assert.equal(submit.disabled, true);
  const callback = new URL(script.src).searchParams.get('onload');
  window[callback]();
  await pending;
  assert.equal(renderOptions.action, 'gallery_photo');
  assert.equal(renderOptions.size, 'compact');
  assert.equal(submit.disabled, false);

  const failed = startPhotoUpload(form, setup);
  script.onerror();
  await failed;
  assert.equal(form.hidden, false);
  assert.equal(submit.disabled, true);
  assert.match(status.textContent, /security check couldn’t load/);
});

import { access, cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { studio, categories, products, gallery } from './content/store.mjs';
import { layout, pages } from './site.mjs';

const root = import.meta.dirname;
const output = join(root, 'dist');
const assets = join(root, 'assets');
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function unique(values, description) {
  requireValue(new Set(values).size === values.length, `${description} must be unique.`);
}

async function checkAsset(src) {
  requireValue(/^\/assets\/(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.[a-z0-9]+$/i.test(src), `Expected a local asset path, received ${src}.`);
  await access(join(root, src));
}

async function checkMedia(item) {
  requireValue(item?.alt?.trim(), 'Each published photo or video needs an accessible description.');
  await checkAsset(item.src);
  if (item.type === 'video') {
    if (item.poster) await checkAsset(item.poster);
    if (item.captions) await checkAsset(item.captions);
  } else {
    requireValue(Number.isInteger(item.width) && item.width > 0 && Number.isInteger(item.height) && item.height > 0,
      `Specify photo dimensions for ${item.src}.`);
  }
}

for (const category of categories) {
  requireValue(slugPattern.test(category.slug) && category.slug !== 'piece' && category.name?.trim(),
    `Invalid category ${category.slug}.`);
}
unique(categories.map(category => category.slug), 'Category slugs');

unique(products.map(product => product.slug), 'Product slugs');
unique(products.map(product => product.id), 'Product identification numbers');
const categorySlugs = new Set(categories.map(category => category.slug));

for (const product of products) {
  const name = product.name || product.slug;
  requireValue(slugPattern.test(product.slug) && typeof product.id === 'string' && product.id.trim(),
    `Invalid slug or ID for ${name}.`);
  requireValue(['draft', 'available', 'sold'].includes(product.status), `Invalid status for ${name}.`);
  const published = product.status === 'available' || (product.status === 'sold' && product.showInGallery);
  if (!published) continue;

  requireValue(product.name?.trim() && product.description?.trim(), `Name and description are required for ${name}.`);
  requireValue(Number.isInteger(product.quantity) && product.quantity >= 0, `Invalid quantity for ${name}.`);
  requireValue(product.status === 'available' ? product.quantity > 0 : product.quantity === 0,
    `Inventory does not match the status of ${name}.`);
  requireValue(Array.isArray(product.categories) && product.categories.length &&
    product.categories.every(category => categorySlugs.has(category)), `Invalid categories for ${name}.`);
  requireValue(Number.isSafeInteger(product.priceMinor) && product.priceMinor > 0 && product.currency === 'USD',
    `Expected a positive USD price in cents for ${name}.`);
  requireValue(Array.isArray(product.photos) && product.photos.length, `Add at least one photo for ${name}.`);
  for (const photo of product.photos) {
    requireValue(photo.type !== 'video', `Expected photographs for ${name}.`);
    await checkMedia(photo);
  }
  if (product.video) {
    requireValue(product.video.type === 'video', `Invalid video record for ${name}.`);
    await checkMedia(product.video);
  }
}

for (const item of [...gallery.filter(item => item.published), ...studio.artistMedia]) await checkMedia(item);
if (studio.soundtrack) {
  requireValue(studio.soundtrack.title?.trim(), 'Provide a title for the approved soundtrack.');
  await checkAsset(studio.soundtrack.src);
}
for (const link of studio.socialLinks) {
  requireValue(link.name?.trim() && new URL(link.url).protocol === 'https:', 'Use labeled HTTPS links for social accounts.');
}

const documents = pages();
unique(documents.map(page => page.path), 'Page paths');
const controlFiles = {
  '_headers': '/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n',
  'robots.txt': 'User-agent: *\nDisallow: /\n',
};

await rm(output, { recursive: true, force: true });
await cp(assets, join(output, 'assets'), { recursive: true });
for (const page of documents) {
  const file = join(output, page.path, page.path.endsWith('/') ? 'index.html' : '');
  await mkdir(join(file, '..'), { recursive: true });
  await writeFile(file, layout(page));
}
for (const [name, contents] of Object.entries(controlFiles)) await writeFile(join(output, name), contents);
console.log(`Built ${documents.length} storefront pages in studio/dist.`);

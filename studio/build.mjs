import { access, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, relative } from 'node:path';
import { studio, categories, products, gallery } from './content/store.mjs';
import { designsWithPhotos, signatureDesigns, storefrontPhotos } from './content/designs.mjs';
import { approvedStorefrontPhotos, artistChoice, customProducts, flagships, heartPairName, photoSelection, storefrontOffers } from './content/storefront.mjs';
import { shareCatalog, stockPhotos } from './content/sharing.mjs';
import { portfolioCategories } from './portfolio.mjs';
import { layout, pages } from './site.mjs';
import { paddedPhoto } from './padded-photo.mjs';
import { productShareTitle } from './assets/social-preview.js';
import { moneyUSD } from './assets/pricing.js';
import { html } from './assets/share-markup.js';

const root = import.meta.dirname;
const privatePreview = process.argv.includes('--private-gallery');
const publicGallery = process.argv.includes('--public-gallery');
if (publicGallery && privatePreview) throw new Error('Choose either the owner preview or the public release build.');
const output = join(root, privatePreview ? 'dist-private' : publicGallery ? 'dist-release' : 'dist');
const assets = join(root, 'assets');
const archiveSource = join(root, publicGallery ? 'published-gallery' : 'private-gallery');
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
for (const category of portfolioCategories) {
  requireValue(!category.shop || categorySlugs.has(category.shop), `Invalid shop route for gallery category ${category.slug}.`);
}

for (const product of products) {
  const name = product.name || product.slug;
  requireValue(slugPattern.test(product.slug) && typeof product.id === 'string' && product.id.trim(),
    `Invalid slug or ID for ${name}.`);
  requireValue(['draft', 'available', 'sold'].includes(product.status), `Invalid status for ${name}.`);
  const published = product.status === 'available' || product.status === 'sold';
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
unique(signatureDesigns.map(design => design.id), 'Signature design IDs');
for (const design of signatureDesigns) {
  requireValue(slugPattern.test(design.id) && design.name?.trim() && design.description?.trim(),
    `Provide an ID, name, and description for ${design.id}.`);
  unique(design.photoIds, `Inspiration photos for ${design.id}`);
  const approvedPhotos = design.approvedPhotos || [];
  unique(approvedPhotos.map(photo => photo.id), `Approved photo IDs for ${design.id}`);
  for (const photo of approvedPhotos) {
    requireValue(slugPattern.test(photo.id) && photo.type !== 'video', `Invalid approved photo for ${design.id}.`);
    await checkMedia(photo);
    for (const variant of photo.variants || []) {
      requireValue(Number.isInteger(variant.width) && variant.width > 0 && variant.width < photo.width,
        `Invalid approved photo size for ${photo.id}.`);
      await checkAsset(variant.src);
    }
  }
}
unique(customProducts.map(product => product.id), 'Custom product IDs');
unique(approvedStorefrontPhotos.map(photo => photo.id), 'Approved storefront photo IDs');
for (const photo of approvedStorefrontPhotos) {
  requireValue(slugPattern.test(photo.id), `Invalid approved storefront photo ID: ${photo.id}.`);
  await checkMedia(photo);
  for (const variant of photo.variants || []) await checkAsset(variant.src);
}
if (studio.soundtrack) {
  requireValue(studio.soundtrack.title?.trim(), 'Provide a title for the approved soundtrack.');
  await checkAsset(studio.soundtrack.src);
}
for (const link of studio.socialLinks) {
  requireValue(link.name?.trim() && new URL(link.url).protocol === 'https:', 'Use labeled HTTPS links for social accounts.');
}

const archiveAssets = new Map();
const archiveCategories = new Set([...portfolioCategories.map(category => category.slug), 'artist', 'customers', 'process']);
const archiveGroups = new Map();

async function archivePhoto(sourcePath, includeInBuild) {
  requireValue(/^photos\/[a-z0-9-]+\/[a-z0-9-]+\.webp$/.test(sourcePath), `Invalid gallery photo path: ${sourcePath}.`);
  const file = join(archiveSource, sourcePath);
  await access(file);
  const assetPath = sourcePath.replace(/^photos\//, 'assets/portfolio/');
  if (includeInBuild) archiveAssets.set(assetPath, file);
  return '/' + assetPath;
}

const imported = [];
if (privatePreview || publicGallery) {
  imported.push(...JSON.parse(await readFile(join(archiveSource, 'gallery.json'), 'utf8')));
  try {
    imported.push(...JSON.parse(await readFile(join(archiveSource, 'gallery-expansion.json'), 'utf8')));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
unique(imported.map(item => item.id), 'Gallery image IDs');
unique(imported.map(item => item.src), 'Gallery image paths');
const archive = [];
for (const item of imported) {
  requireValue(/^gallery-(?:add-)?[0-9]{3}$/.test(item.id) && archiveCategories.has(item.category), `Invalid gallery record ${item.id}.`);
  requireValue(!item.design || signatureDesigns.some(design => design.id === item.design), `Unrecognized design on ${item.id}.`);
  requireValue(item.title?.trim() && item.alt?.trim() && typeof item.displayDefault === 'boolean',
    `Provide a title, accessible description, and display setting for ${item.id}.`);
  requireValue(Number.isInteger(item.width) && item.width > 0 && Number.isInteger(item.height) && item.height > 0,
    `Invalid gallery image dimensions for ${item.id}.`);
  if (item.group) {
    requireValue(slugPattern.test(item.group) && !item.group.startsWith('gallery-'), `Invalid group for ${item.id}.`);
    requireValue(!archiveGroups.has(item.group) || archiveGroups.get(item.group) === item.category,
      `Gallery group ${item.group} spans multiple categories.`);
    archiveGroups.set(item.group, item.category);
  }
  const src = await archivePhoto(item.src, item.displayDefault);
  const variants = [];
  for (const variant of item.variants) {
    requireValue(Number.isInteger(variant.width) && variant.width > 0 && variant.width < item.width,
      `Invalid responsive image width for ${item.id}.`);
    variants.push({ width: variant.width, src: await archivePhoto(variant.src, item.displayDefault) });
  }
  if (item.displayDefault) archive.push({ ...item, src, variants });
}

const portfolio = storefrontPhotos(archive);
const designs = designsWithPhotos(portfolio);
const shares = shareCatalog(portfolio, designs, products);
const documents = pages(archive, { privatePreview, publicGallery, sharing: shares });
unique(documents.map(page => page.path), 'Page paths');
const controlFiles = publicGallery ? {
  '_headers': '/*\n  X-Content-Type-Options: nosniff\n/owner/*\n  X-Robots-Tag: noindex, nofollow\n',
  'robots.txt': `User-agent: *\nDisallow: /owner/\nAllow: /api/listings\nDisallow: /api/\nSitemap: ${studio.origin}/sitemap.xml\n`,
  'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${documents.filter(page =>
    !page.path.startsWith('/owner/') && !page.noIndex && !page.canonicalPath && page.path !== '/404.html')
    .map(page => `<url><loc>${studio.origin}${page.path}</loc></url>`).join('\n')}\n</urlset>\n`,
} : {
  '_headers': '/*\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n',
  'robots.txt': 'User-agent: *\nDisallow: /\n',
};

await rm(output, { recursive: true, force: true });
await mkdir(output, { mode: privatePreview ? 0o700 : 0o755 });
const retiredDecoration = new Set(['cosmic-ink.webp', 'cosmic-ink-small.webp', 'studio-icon.png']);
await cp(assets, join(output, 'assets'), { recursive: true, filter: source => !retiredDecoration.has(relative(assets, source)) });
for (const [assetPath, source] of archiveAssets) {
  const file = join(output, assetPath);
  await mkdir(dirname(file), { recursive: true });
  await cp(source, file);
}
const socialPreviews = new Map();
const stockByPath = new Map(products.map(item => [`/shop/piece/${item.slug}/`, item]));
await mkdir(join(output, 'assets/social'), { recursive: true });
for (const page of documents) {
  if (page.sharing && page.image) {
    let socialImage = socialPreviews.get(page.image);
    if (!socialImage) {
      const original = await readFile(join(output, page.image));
      const hash = createHash('sha256').update(original).digest('hex').slice(0, 20);
      socialImage = `/assets/social/v1-${hash}.jpg`;
      await writeFile(join(output, socialImage), await paddedPhoto(original));
      socialPreviews.set(page.image, socialImage);
    }
    page.socialPreview = socialImage;
    const item = stockByPath.get(page.path);
    if (item) {
      page.socialTitle = productShareTitle(item.name, item.size, item.priceMinor == null ? '' : moneyUSD(item.priceMinor));
      page.socialProduct = `<meta property="product:retailer_item_id" content="${html(item.id)}">` +
        (item.priceMinor == null ? '' : `<meta property="product:price:amount" content="${(item.priceMinor / 100).toFixed(2)}"><meta property="product:price:currency" content="USD">`);
    }
  }
  const file = join(output, page.path, page.path.endsWith('/') ? 'index.html' : '');
  await mkdir(join(file, '..'), { recursive: true });
  await writeFile(file, layout(page, { launch: publicGallery }));
}
for (const [name, contents] of Object.entries(controlFiles)) await writeFile(join(output, name), contents);
const worker = join(output, '_worker.js');
await mkdir(worker);
for (const name of ['index.js', 'api.js', 'access.js', 'notifications.js', 'workflow.js', 'request.js', 'art-in-action.js', 'pricing-store.js', 'listings.js', 'references.js', 'referrals.js', 'tracker.js']) {
  await cp(join(root, 'orders', name), join(worker, name));
}
await cp(join(assets, 'pricing.js'), join(worker, 'pricing.js'));
await cp(join(assets, 'share-markup.js'), join(worker, 'share-markup.js'));
await cp(join(assets, 'social-preview.js'), join(worker, 'social-preview.js'));
await cp(join(assets, 'shop-stock.js'), join(worker, 'shop-stock.js'));
const template = layout({ title: 'TDH_LISTING_TITLE', description: 'TDH_LISTING_DESCRIPTION', path: '/TDH_LISTING_PATH',
  canonicalPath: '/TDH_LISTING_CANONICAL', socialPath: '/TDH_LISTING_PATH',
  body: 'TDH_LISTING_BODY', image: '/TDH_LISTING_PHOTO', imageAlt: 'TDH_LISTING_ALT',
  socialTitle: 'TDH_LISTING_SOCIALTITLE', socialProduct: 'TDH_LISTING_SOCIAL', sharing: 'TDH_LISTING_TRACK', active: 'shop' }, { launch: publicGallery });
await writeFile(join(worker, 'listing-shell.js'), `export const listingShell = ${JSON.stringify(template
  .replaceAll('https://shop.tyedyedhippie.com/TDH_LISTING_CANONICAL', 'https://shop.tyedyedhippie.comTDH_LISTING_CANONICAL')
  .replaceAll('https://shop.tyedyedhippie.com/TDH_LISTING_PATH', 'https://shop.tyedyedhippie.comTDH_LISTING_PATH')
  .replaceAll('https://shop.tyedyedhippie.com/TDH_LISTING_PHOTO', 'TDH_LISTING_PHOTO'))};\n`);
const stock = new Map(stockPhotos(products).map(photo => [photo.id, photo]));
const references = new Map([...portfolio.filter(photo => photo.category !== 'process').map(photo => [photo.id, photo]), ...stock]);
if (privatePreview || publicGallery) {
  for (const id of [...storefrontOffers.map(offer => offer.photo).filter(Boolean), ...flagships.flatMap(collection => collection.photoIds),
    ...signatureDesigns.flatMap(design => design.photoIds)]) {
    requireValue(references.has(id), `No authentic photo is configured for ${id}.`);
  }
}
const catalog = {
  priced: true,
  products: customProducts,
  shares,
  categories,
  designs: [artistChoice, ...designs.map(({ id, name }) => ({ id, name }))],
  photos: [...references.values()].map(photo => {
    const { id, src, alt, variants } = photo;
    const selection = stock.has(id) ? photo : photoSelection(photo);
    return { id, src, alt, title: photo.title, thumb: variants?.[0]?.src, product: selection.product,
      design: selection.design, collection: selection.collection, pair: heartPairName(photo) };
  }),
};
await writeFile(join(worker, 'catalog.js'), `export const catalog = ${JSON.stringify(catalog)};\n`);
console.log(`Built ${documents.length} storefront pages in ${output}.`);

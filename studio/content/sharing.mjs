import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { priceLabel, defaultPricing } from '../assets/pricing.js';
import { flagships, matchingHearts, photoSelection, storefrontOffers } from './storefront.mjs';
import { customOrderPath, listingPath } from '../assets/share-markup.js';

const photoSlugs = JSON.parse(readFileSync(new URL('./photo-share-slugs.json', import.meta.url), 'utf8'));
const madeToOrder = 'Handcrafted to order';
const historical = 'Past creation · Custom versions available';

export const offerId = offer => [offer.product, offer.design, offer.collection].filter(Boolean).join('-');
export const offerPath = offer => `/custom-creations/${offerId(offer)}/`;
export const photoSharePath = photo => `/artwork/${Object.hasOwn(photoSlugs, photo.id) ? photoSlugs[photo.id] : photo.id}/`;
export const coverOf = design => design.photos.find(photo => photo.id === design.cover) || design.photos[0];

const stockPhotoId = (product, photo) => photo.id || 'stock-' + product.slug.slice(0, 34) + '-' +
  createHash('sha256').update(photo.src).digest('hex').slice(0, 16);

export function stockPhotos(products) {
  return products.filter(product => product.status !== 'draft').flatMap(product => product.photos.map(photo => ({
    ...photo, id: stockPhotoId(product, photo), title: product.name,
    product: product.customProduct || 'other', design: product.design || 'artist-choice', collection: product.customOption,
  })));
}

export function shareCatalog(photos, designs, products) {
  const byId = new Map(photos.map(photo => [photo.id, photo]));
  const records = [];
  const add = (item, selection = {}, cover, examples = []) => {
    const product = selection.product;
    const design = product && priceLabel(defaultPricing, product, selection.design, selection.collection) ? selection.design : '';
    records.push({ ...item, product, design, referenceDesign: cover?.design || selection.design, collection: selection.collection,
      photo: cover?.id, image: cover?.src, alt: cover?.alt,
      photos: [...new Set([cover?.id, ...examples.map(photo => photo.id)].filter(Boolean))],
      price: item.price || (product ? priceLabel(defaultPricing, product, design, selection.collection) : '') });
  };
  for (const design of designs) {
    const cover = coverOf(design);
    add({ id: 'design:' + design.id, name: design.name, description: design.description, path: `/designs/${design.id}/`, availability: madeToOrder },
      photoSelection(cover, { design: design.id, product: design.id === 'galaxy' ? 'galaxy-request' : undefined }), cover, design.photos);
  }
  for (const collection of flagships) {
    const cover = byId.get(collection.detailPhoto) || byId.get(collection.photoIds[0]);
    add({ id: 'collection:' + collection.id, name: collection.title, description: collection.description,
      path: `/${collection.id}/`, availability: madeToOrder },
    photoSelection(cover, { product: collection.id, collection: collection.collection }), cover, [...collection.photoIds, collection.companionPhoto, collection.detailPhoto].map(id => byId.get(id)).filter(Boolean));
  }
  const hearts = matchingHearts.examples.flatMap(example => example.photos.map(([id]) => byId.get(id))).filter(Boolean);
  const heart = byId.get('gallery-add-122') || hearts[0];
  add({ id: 'collection:matching-couples', name: matchingHearts.name, description: matchingHearts.copy.slice(0, 2).join(' '),
    path: '/matching-couples/', availability: madeToOrder }, photoSelection(heart, { product: matchingHearts.id }), heart, hearts);
  for (const offer of storefrontOffers) {
    const cover = byId.get(offer.expansionPhoto) || byId.get(offer.photo);
    add({ id: 'offer:' + offerId(offer), name: offer.title, description: offer.copy, path: offerPath(offer), availability: madeToOrder },
      photoSelection(cover, offer), cover);
  }
  for (const [product, rule] of Object.entries(defaultPricing.products)) {
    const path = offerPath({ product });
    if (records.some(item => item.path === path)) continue;
    const featured = records.find(item => item.product === product && item.photo);
    const cover = byId.get(featured?.photo);
    add({ id: 'offer:' + product, name: rule.name, path, availability: madeToOrder,
      description: featured?.description || 'Tell me which colors and details you’d like for your custom creation.' },
    { product, design: featured?.design, collection: featured?.collection }, cover);
  }
  for (const photo of photos.filter(item => item.category !== 'process')) {
    add({ id: 'art:' + photo.id, name: photo.title, description: photo.alt, path: photoSharePath(photo), availability: historical },
      photoSelection(photo), photo);
  }
  const stock = stockPhotos(products);
  for (const product of products.filter(item => item.status !== 'draft')) {
    const examples = stock.filter(photo => product.photos.some(item => photo.id === stockPhotoId(product, item)));
    add({ id: 'stock:' + product.slug, name: product.name, description: product.description, path: listingPath(product.slug),
      availability: product.status === 'available' ? 'Available now' : 'Sold out · Original piece',
      priceMinor: product.priceMinor, price: product.priceMinor ? new Intl.NumberFormat('en-US', { style: 'currency', currency: product.currency }).format(product.priceMinor / 100) : '',
      custom: product.allowCustom !== false }, examples[0], examples[0], examples);
  }
  return records;
}

export function shareOrderLink(item, photo) {
  return customOrderPath + '?' + new URLSearchParams({ listing: item.id, ...((photo || item.photo) ? { photo: photo || item.photo } : {}) });
}

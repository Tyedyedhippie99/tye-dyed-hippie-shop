import { portfolioPhotoCopy } from './portfolio-copy.mjs';
import { approvedStorefrontPhotos } from './storefront.mjs';

// Add confirmed designs here. Only list photo IDs with an identified design.
export const signatureDesigns = [
  { id: 'mr-charlie', name: 'Mr. Charlie',
    description: 'Bands of rainbow color circle through a dark ground. See Mr. Charlie’s black-and-rainbow rings alongside Hearts in these previous creations.',
    photoIds: ['gallery-039', 'gallery-050'] },
  { id: 'hearts', name: 'Hearts',
    description: 'A bold heart can stand on its own or come together across two shirts. Choose a past piece for color and placement inspiration.',
    photoIds: ['gallery-014', 'gallery-015', 'gallery-035', 'gallery-036', 'gallery-057', 'gallery-065', 'gallery-066'] },
  { id: 'spiral', name: 'Spiral',
    description: 'Color winds outward in a flowing spiral. Choose your own palette for a broad swirl across a shirt or hoodie.',
    photoIds: ['gallery-051', 'gallery-020'] },
  { id: 'ripple', name: 'Ripple',
    description: 'Waves of color cross the garment in broad, uneven bands. This Ripple T-shirt blends deep blue and violet with red, gold, and flashes of green.',
    photoIds: ['gallery-058'] },
  { id: 'galaxy', name: 'Galaxy',
    description: 'Layers of color and scattered light flecks create a star-field effect across shirts, hoodies and overalls.',
    photoIds: ['gallery-024', 'gallery-037', 'gallery-044', 'gallery-045', 'gallery-046', 'gallery-069'] },
  { id: 'peace-signs', name: 'Peace Signs',
    description: 'A peace sign becomes the focal point of the garment, framed by color across the body or the sleeves.',
    photoIds: ['gallery-007', 'gallery-063', 'gallery-064'] },
];

export const paymentMessage = 'Once we receive your custom creation request, Andrew will personally contact you to discuss your design, confirm pricing and establish an estimated completion date. We accept Zelle, Venmo and Cash App. Payment arrangements will be provided once your order details have been finalized.';

export function designsWithPhotos(photos) {
  const byId = new Map(photos.map(photo => [photo.id, photo]));
  return signatureDesigns.map(design => ({
    ...design,
    photos: [...new Map([
      ...(design.approvedPhotos || []).map(photo => [photo.id, photo]),
      ...design.photoIds.flatMap(id => byId.has(id) ? [[id, byId.get(id)]] : []),
      ...photos.filter(photo => photo.design === design.id).map(photo => [photo.id, photo]),
    ]).values()],
  }));
}

export function storefrontPhotos(importedPhotos) {
  const photos = new Map([...approvedStorefrontPhotos, ...importedPhotos].map(photo => [photo.id, photo]));
  const byDesign = new Map(signatureDesigns.flatMap(design =>
    [...design.photoIds, ...(design.approvedPhotos || []).map(photo => photo.id)].map(id => [id, design.id])));
  return [...photos.values()].map(photo => ({
    ...photo, ...portfolioPhotoCopy[photo.id], design: byDesign.get(photo.id) || photo.design,
  }));
}

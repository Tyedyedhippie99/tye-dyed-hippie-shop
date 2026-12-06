// Add confirmed designs here. Only list photo IDs that Andrew has associated with a design.
export const signatureDesigns = [
  { id: 'mr-charlie', name: 'Mr. Charlie',
    description: 'Bands of rainbow color circle through a dark ground. See Mr. Charlie’s black-and-rainbow rings alongside Hearts in these previous creations.',
    photoIds: ['gallery-039', 'gallery-050'] },
  { id: 'hearts', name: 'Hearts',
    description: 'A bold heart can stand on its own or come together across two shirts. Choose a past piece for color and placement inspiration.',
    photoIds: ['gallery-015', 'gallery-036', 'gallery-057', 'gallery-066'] },
  { id: 'ripple', name: 'Ripple',
    description: 'Waves of color cross the garment in broad, uneven bands. This Ripple T-shirt blends deep blue and violet with red, gold, and flashes of green.',
    photoIds: ['gallery-058'] },
  { id: 'galaxy', name: 'Galaxy',
    description: 'Layers of color and scattered light flecks create a star-field effect across shirts, hoodies and overalls.',
    photoIds: ['gallery-024', 'gallery-037', 'gallery-044', 'gallery-069'] },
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
    ]).values()],
  }));
}

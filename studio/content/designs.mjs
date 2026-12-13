import { portfolioPhotoCopy } from './portfolio-copy.mjs';
import { approvedStorefrontPhotos } from './storefront.mjs';

// Add confirmed designs here. Only list photo IDs with an identified design.
export const signatureDesigns = [
  { id: 'mr-charlie', name: 'Mr. Charlie',
    description: 'My Mr. Charlie design is all about bright rings popping against the black. Tell me which colors you’d like to see next to each other and I’ll make a colorway for you.',
    cover: 'gallery-add-079',
    photoIds: ['gallery-039', 'gallery-050'],
    story: {
      heading: 'The Story Behind Mr. Charlie Deep Space',
      body: 'I saw a similar design on YouTube one day and decided to make it my own using black, something not a lot of tie-dyers were doing back then. My first one came out pretty horrible, and Lori still has that shirt today, much to my embarrassment! 😂 After several attempts, I finally got it right, and when I finished rinsing it out and opened it up, the Grateful Dead’s Mr. Charlie was playing on the radio, and that’s how it got its name. Before I even announced the name, my friend Charley ordered one and loved it so much that he ended up buying shirts for family and friends, tablecloths, curtains and even bedsheets, becoming my honorary Mr. Charlie. When I first posted it, several tie-dyers told me black didn’t belong in tie-dye, but thousands of tie-dyes later, I think they were wrong! Sometimes you just have to do things a little differently and see where it takes you.',
      actionLabel: 'Order Your Own Mr. Charlie',
      photosHeading: 'The Evolution of Mr. Charlie',
    } },
  { id: 'hearts', name: 'Hearts',
    description: 'I can put one big heart front and center, or give each of you half a heart on your own shirt. Tell me who it’s for and what colors say love to you.',
    cover: 'gallery-add-113',
    photoIds: ['gallery-014', 'gallery-015', 'gallery-035', 'gallery-036', 'gallery-057', 'gallery-065', 'gallery-066'] },
  { id: 'spiral', name: 'Spiral',
    description: 'Give me two colors or the whole rainbow and I’ll wind them into a spiral. I like seeing where the color lands, all the way out to the sleeves.',
    cover: 'gallery-add-070',
    photoIds: ['gallery-051', 'gallery-020'] },
  { id: 'ripple', name: 'Ripple',
    description: 'I let waves of color roll right across the fabric on this one. You can go deep blue with a little gold peeking through, or tell me what colors you’d like to see ripple together.',
    photoIds: ['gallery-058'] },
  { id: 'lost-universe', name: 'Lost Universe',
    description: 'This shirt is part of my Lost Universe collection. I layered blues, violet and green with little flecks of light. Tell me what colors you’d like in yours.',
    cover: 'gallery-add-023',
    photoIds: [] },
  { id: 'galaxy', name: 'Galaxy',
    description: 'Here’s where I get to play with a little outer space. I layer deep colors with flecks of light. Give me a few colors and we can get as far out as you like.',
    cover: 'gallery-037',
    photoIds: ['gallery-024', 'gallery-037', 'gallery-044', 'gallery-045', 'gallery-046', 'gallery-069'] },
  { id: 'peace-signs', name: 'Peace Signs',
    description: 'Peace and love, right on your sleeve if you like. I can put the peace sign up front and let your favorite colors spread out around it.',
    photoIds: ['gallery-007', 'gallery-063', 'gallery-064'] },
  { id: 'smiley-face', name: 'Smiley Face',
    description: 'I put a big smile right in the middle. Pick your colors and I’ll give the smile a little room to shine.',
    photoIds: ['gallery-041'] },
];

export const paymentMessage = 'When I get your request, I’ll reach out so we can talk through your design, the price and when it might be ready. I accept Zelle, Venmo and Cash App. I’ll share payment details after we’ve worked out your order.';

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

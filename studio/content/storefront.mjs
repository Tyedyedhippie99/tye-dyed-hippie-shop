import { customOrderPath } from '../assets/share-markup.js';

export const artistChoice = { id: 'artist-choice', name: 'Leave the design to Andrew' };
export const salesMessage = 'Your Colors. Your Style. Your Original Creation.';
export const handcrafted = 'I make each piece by hand. Pick a design and colors you love, and I’ll make something with its own character. That’s one of my favorite things about TYE DYE.';
export const paymentTiming = 'I’ll send you photos of your finished piece for your approval. Full payment, including shipping and any applicable taxes, is due after you approve the photos and before your order ships.';
export const sizingConfirmation = 'I’ll confirm your sizing and check garment availability with you before I start.';

// Add only artwork photographs that Andrew has approved for public storefront use.
export const approvedStorefrontPhotos = [];

export const matchingHearts = {
  id: 'two-hearts-become-one',
  name: 'Two Hearts Become One',
  button: 'Order Your Matching Heart Shirts',
  copy: [
    'Two Shirts. One Heart.',
    'Stand beside the one you love, put your arms around each other, and bring your two hearts together.',
    'Choose your favorite colors and individual shirt sizes, and I would love to make a pair special for you!',
    'Perfect for anniversaries, weddings, engagements, Valentine’s Day or simply celebrating your love for one another.',
  ],
  examples: [
    { name: 'See the shirts worn together', photos: [
      ['gallery-add-122', 'The heart comes together'], ['gallery-add-123', 'The half hearts worn side by side'],
    ] },
    { name: 'Rainbow and blue matching shirts', photos: [
      ['gallery-036', 'Joined'], ['gallery-035', 'Separated'],
    ] },
    { name: 'Warm rainbow matching shirts', photos: [
      ['gallery-add-100', 'Joined'], ['gallery-add-099', 'Separated'],
    ] },
    { name: 'Multicolor matching shirts', photos: [
      ['gallery-066', 'Joined'], ['gallery-065', 'Separated'],
    ] },
  ],
};
const heartExamples = new Map(matchingHearts.examples.flatMap(example =>
  example.photos.map(([id]) => [id, example.name])));
export const heartPairName = photo => heartExamples.get(photo?.id);

export const beddingSizes = ['California King', 'King', 'Queen', 'Full', 'Twin', 'Twin XL'];
export const overallsSizes = [
  { name: 'XS', waist: '26–28' },
  { name: 'S', waist: '30–32' },
  { name: 'M', waist: '33–34' },
  { name: 'L', waist: '36–38' },
  { name: 'XL', waist: '40–41' },
  { name: 'XXL', waist: '42–44' },
  { name: '3XL', waist: '46–47' },
  { name: '4XL', waist: '48–50', limited: true },
];

export const customProducts = [
  { id: 'bedding', name: 'Custom TYE DYED Bedding', sizes: beddingSizes, variants: [
    ['complete-set', 'Complete bedding set'], ['pillowcases', 'Matching pillowcase pair'],
  ] },
  { id: 'overalls', name: 'Custom TYE DYED Overalls', overallsSizes, variants: [
    ['individual', 'Individual overalls'], ['couples', 'Matching couples overalls'],
    ['family', 'Matching family overalls'], ['group', 'Group overalls'],
  ] },
  { id: 'shirt', name: 'T-shirt' },
  { id: 'long-sleeve', name: 'Long-sleeve shirt' },
  { id: 'hoodie', name: 'Hoodie' },
  { id: 'dress', name: 'Dress' },
  { id: matchingHearts.id, name: matchingHearts.name },
  { id: 'couples', name: 'Matching couples collection' },
  { id: 'family', name: 'Matching family collection' },
  { id: 'group', name: 'Custom group order' },
  { id: 'faith', name: 'Christian-inspired creation' },
  { id: 'pants', name: 'Pants' },
  { id: 'textile', name: 'Textile or wall hanging' },
  { id: 'tank-top', name: 'Sleeveless top' },
  { id: 'sweatshirt', name: 'Sweatshirt' },
  { id: 'button-up', name: 'Button-up shirt' },
  { id: 'baby-one-piece', name: 'Baby one-piece' },
  { id: 'other', name: 'Another custom creation' },
];

export const flagships = [
  { id: 'bedding', title: 'Custom TYE DYED Bedding', photoIds: ['gallery-070', 'gallery-040', 'gallery-049'],
    detailPhoto: 'gallery-add-095', companionPhoto: 'gallery-add-027',
    subtitle: 'Why should your clothes have all the fun?',
    description: 'Let’s bring some groovy color into your bedroom! Choose your favorite colors and bed size, and I’ll create a bedding set especially for you.',
    details: 'I can make a complete bedding set in your colors. Each set includes a fitted sheet, a flat sheet and coordinating pillowcases. I also make matching pillowcase pairs separately.',
    seo: 'Request a complete custom TYE DYED bedding set in six standard sizes or a matching pair of pillowcases.',
    button: 'Order Custom Bedding', collection: 'complete-set' },
  { id: 'overalls', title: 'Custom TYE DYED Overalls', photoIds: ['gallery-024', 'gallery-003', 'gallery-025', 'gallery-009'],
    companionPhoto: 'gallery-025',
    subtitle: 'Life’s too short for boring overalls!',
    description: 'Whether you’re heading to a concert, hanging out with friends or just bringing a little more color into the world, I’d love to make you a pair that reflects your personality.',
    details: 'I can make one pair for you, two for a couple or a whole set for your family or group. Send me your preferred sizes and any waist or inseam measurements you know.',
    seo: 'Request custom TYE DYED overalls in your colors or coordinate matching family, couples, and group overalls with Andrew.',
    button: 'Order Custom Overalls', collection: 'individual' },
];

export const storefrontOffers = [
  { title: 'Heart Shirts', product: 'shirt', design: 'hearts', photo: 'gallery-015', expansionPhoto: 'gallery-add-113', shop: 't-shirts',
    copy: 'Tell me what colors feel like love to you. I’ll put them around a bold heart of your own.' },
  { title: 'Mr. Charlie Shirts', product: 'shirt', design: 'mr-charlie', photo: 'gallery-039', expansionPhoto: 'gallery-add-079', shop: 't-shirts',
    copy: 'I’ll wrap those signature Mr. Charlie rings around a shirt in the colors you choose.' },
  { title: 'Spiral Shirts', product: 'shirt', design: 'spiral', photo: 'gallery-051', expansionPhoto: 'gallery-add-070', shop: 't-shirts',
    copy: 'Give me a few colors to play with and I’ll let them wind right across your shirt.' },
  { title: 'Ripple Designs', product: 'shirt', design: 'ripple', photo: 'gallery-058', shop: 't-shirts',
    copy: 'I’ll send waves of your favorite colors rolling across a custom Ripple shirt.' },
  { title: 'Lost Universe Collection', product: 'shirt', design: 'lost-universe', expansionPhoto: 'gallery-add-023', shop: 't-shirts',
    copy: 'This shirt is from my Lost Universe collection. Let’s make one in your colors.' },
  { title: 'Galaxy Designs', product: 'galaxy-request', design: 'galaxy', photo: 'gallery-037', shop: 't-shirts',
    copy: 'Tell me what your little corner of the universe looks like. I’ll bring the stars.' },
  { title: 'Peace Sign Designs', product: 'shirt', design: 'peace-signs', photo: 'gallery-007', shop: 't-shirts',
    copy: 'I’ll put peace front and center, with your favorite colors all around it.' },
  { title: 'Smiley Face Shirts', product: 'shirt', design: 'smiley-face', photo: 'gallery-041', shop: 't-shirts',
    copy: 'Pick the colors you’d like around that big smile.' },
  { title: 'Hoodies', product: 'hoodie', design: 'spiral', photo: 'gallery-020', shop: 'hoodies',
    copy: 'Let’s make your favorite layer a little brighter. I can carry the color all the way out to the sleeves.' },
  { title: 'Long-Sleeve Shirts', product: 'long-sleeve', design: 'hearts', photo: 'gallery-014', expansionPhoto: 'gallery-add-082', shop: 'long-sleeve-shirts',
    copy: 'Give me a few colors you love and I’ll keep them flowing right down the sleeves.' },
  { title: 'Tank Tops', product: 'tank-top', design: 'spiral', expansionPhoto: 'gallery-add-052', copy: 'Pick your favorite colors and let’s make a tank top for bright days.' },
  { title: 'Crewneck Sweatshirts', product: 'sweatshirt', design: 'spiral', expansionPhoto: 'gallery-add-060', copy: 'Stay cozy in something I dyed just for you.' },
  { title: 'Little Hippies', product: 'baby-one-piece', expansionPhoto: 'gallery-add-031', copy: 'A little color for your littlest hippies. Ask me about onesies or children’s T-shirts.' },
  { title: 'Dresses', product: 'dress', design: 'hearts', photo: 'gallery-057', expansionPhoto: 'gallery-add-051', shop: 'dresses',
    copy: 'I’ll make a dress in your colors, and I’d love to work in a heart if that feels like you.' },
  { title: 'Matching Couples Collections', product: matchingHearts.id, design: 'hearts', photo: 'gallery-036', collectionPage: '/matching-couples/',
    copy: 'I can make two pieces that go together, right down to a heart you share.' },
  { title: 'Matching Family Collections', product: 'overalls', collection: 'family', photo: 'gallery-003',
    copy: 'Tell me your family’s sizes and pick some colors together. I’ll take it from there.' },
  { title: 'Custom Group Orders', product: 'group', design: 'mr-charlie', photo: 'gallery-050',
    copy: 'Tell me who you’re bringing together and I’ll help you find colors and a design that suit the occasion.' },
  { title: 'Christian-Inspired Creations', product: 'faith', photo: 'gallery-067', shop: 'christian-inspired-creations',
    copy: 'My faith shapes what I make. Tell me the colors or details that mean something to you.' },
];

const categoryOrders = {
  't-shirts': ['shirt', 'Request a Custom Shirt'],
  'long-sleeve': ['long-sleeve', 'Order a Custom Long Sleeve'],
  hoodies: ['hoodie', 'Create Your Own Hoodie'],
  overalls: ['overalls', 'Order Custom Overalls', 'individual'],
  pants: ['pants', 'Request Custom Pants'],
  dresses: ['dress', 'Order a Custom Dress'],
  'matching-sets': ['couples', 'Create a Matching Set'],
  bedding: ['bedding', 'Design Your Custom Bedding', 'complete-set'],
  textiles: ['textile', 'Request a Custom Textile'],
  faith: ['faith', 'Order a Faith-Inspired Creation'],
  customers: ['group', 'Request Something Like This'],
  artist: ['overalls', 'Order Custom Overalls', 'individual'],
  'tank-tops': ['tank-top', 'Order a Custom Sleeveless Top'],
  sweatshirts: ['sweatshirt', 'Order a Custom Sweatshirt'],
  baby: ['baby-one-piece', 'Request a Custom Baby One-Piece'],
  'specialty-clothing': ['other', 'Request Something Like This'],
};

const photoOrders = {
  'gallery-003': ['overalls', 'Dress Your Family in Color', 'family'],
  'gallery-004': ['overalls', 'Dress Your Family in Color', 'family'],
  'gallery-005': ['overalls', 'Dress Your Family in Color', 'family'],
  'gallery-025': ['overalls', 'Order Matching Overalls', 'couples'],
  'gallery-027': ['overalls', 'Order Custom Overalls', 'individual'],
  'gallery-039': ['family', 'Order Your Own Mr. Charlie'],
  'gallery-045': ['overalls', 'Order a Coordinated Outfit', 'individual'],
  'gallery-046': ['shirt', 'Create Your Custom Galaxy Shirt'],
  'gallery-050': ['group', 'Order Your Own Mr. Charlie'],
  'gallery-022': ['shirt', 'Request a Custom Shirt'],
  'gallery-026': ['pants', 'Request Custom Pants'],
  'gallery-add-010': ['couples', 'Create a Matching Set'],
  'gallery-add-019': ['other', 'Request Something Like This'],
  'gallery-add-030': ['shirt', 'Request a Custom Shirt'],
  'gallery-add-057': ['couples', 'Create a Matching Set'],
  'gallery-add-072': ['shirt', 'Request a Custom Shirt'],
  'gallery-add-085': ['button-up', 'Request a Custom Button-Up'],
  'gallery-add-107': ['overalls', 'Order Custom Overalls', 'individual'],
};

export function photoSelection(photo, defaults = {}) {
  if ((!defaults.product || defaults.product === matchingHearts.id) && (defaults.product === matchingHearts.id || heartPairName(photo))) {
    return { product: matchingHearts.id, design: 'hearts', photo: photo?.id, button: matchingHearts.button };
  }
  if (photo?.category === 'customers' && photo.collection) {
    return { product: 'overalls', design: photo.design || artistChoice.id, photo: photo.id,
      collection: photo.collection, button: 'Order Custom Overalls' };
  }
  const [product, button, collection] = photoOrders[photo?.id] || categoryOrders[photo?.category] || ['shirt', 'Request Something Like This'];
  return { product: defaults.product || product, design: defaults.design || photo?.design || artistChoice.id,
    photo: photo?.id, collection: defaults.collection || (!defaults.product || defaults.product === product ? photo?.collection || collection : undefined), button };
}

export function orderLink(selection = {}) {
  const query = new URLSearchParams();
  for (const key of ['product', 'design', 'photo', 'collection', 'listing']) {
    if (selection[key]) query.set(key, selection[key]);
  }
  return query.size ? `${customOrderPath}?${query}` : '/custom/';
}

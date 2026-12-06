export const artistChoice = { id: 'artist-choice', name: 'Leave the design to Andrew' };
export const salesMessage = 'Your Colors. Your Style. Your Original Creation.';
export const handcrafted = 'Every creation is individually handcrafted. Choose your favorite signature design and colors, but no two creations will ever be exactly alike. That is the beauty of original TYE DYE artwork.';
export const paymentPolicy = 'No upfront payments or deposits accepted.';
export const paymentTiming = 'Andrew will send photographs of your finished piece for your approval. Full payment is due after you approve the photos and before your order ships.';
export const sizingConfirmation = 'Andrew will personally confirm all sizing and garment availability before production.';

// Add only artwork photographs that Andrew has approved for public storefront use.
export const approvedStorefrontPhotos = [];

export const matchingHearts = {
  id: 'two-hearts-become-one',
  name: 'Two Hearts Become One',
  button: 'Order Your Matching Heart Shirts',
  copy: [
    'Two shirts. One heart. Stand beside the one you love, put your arms around each other, and bring your two hearts together.',
    'Choose your favorite colors and individual shirt sizes, and I would love to make a pair special for you!',
    'Perfect for couples, weddings, anniversaries, Valentine’s Day or simply celebrating your love for one another.',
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
    ['complete-set', 'Complete bedding set'], ['fitted-sheet', 'Fitted sheet'], ['flat-sheet', 'Flat sheet'],
    ['pillowcases', 'Pillowcases'], ['coordinated', 'Coordinated bedding combination'],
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
    subtitle: 'Why Just Wear Color When You Can Sleep in It?',
    description: 'Transform your bedroom into an original work of art with individually handcrafted TYE DYED bedding, designed specifically for you.',
    details: 'Start with a complete coordinated bedding set or order custom TYE DYED sheets and pillowcases. Choose fitted sheets, flat sheets, or a combination in California King, King, Queen, Full, Twin, or Twin XL.',
    seo: 'Request custom TYE DYED bedding, sheets, pillowcases, or a complete coordinated bedding set in six standard sizes.',
    button: 'Order Custom Bedding', collection: 'complete-set' },
  { id: 'overalls', title: 'Custom TYE DYED Overalls', photoIds: ['gallery-024', 'gallery-003', 'gallery-025', 'gallery-009'],
    subtitle: 'Wear Your Personality. Live in Color.',
    description: 'Individually handcrafted overalls featuring your favorite colors and signature designs. Create something uniquely yours or coordinate matching creations for couples and families.',
    details: 'Request one pair of custom TYE DYED overalls, matching couples overalls, matching family overalls, or a group order. Share preferred sizes and waist or inseam measurements if you know them.',
    seo: 'Request custom TYE DYED overalls in your colors or coordinate matching family, couples, and group overalls with Andrew.',
    button: 'Order Custom Overalls', collection: 'individual' },
];

export const storefrontOffers = [
  { title: 'Heart Shirts', product: 'shirt', design: 'hearts', photo: 'gallery-015', expansionPhoto: 'gallery-add-113', shop: 't-shirts',
    copy: 'Frame a bold heart with your favorite colors and make it yours.' },
  { title: 'Mr. Charlie Shirts', product: 'shirt', design: 'mr-charlie', photo: 'gallery-039', expansionPhoto: 'gallery-add-079', shop: 't-shirts',
    copy: 'Choose the colors for Mr. Charlie’s signature rings on a shirt made for you.' },
  { title: 'Spiral Shirts', product: 'shirt', design: 'spiral', photo: 'gallery-051', expansionPhoto: 'gallery-add-070', shop: 't-shirts',
    copy: 'Pick the colors that wind through your individually handcrafted spiral.' },
  { title: 'Ripple Designs', product: 'shirt', design: 'ripple', photo: 'gallery-058', shop: 't-shirts',
    copy: 'Let your colors flow across a custom Ripple shirt.' },
  { title: 'Galaxy Designs', product: 'shirt', design: 'galaxy', photo: 'gallery-037', expansionPhoto: 'gallery-add-023', shop: 't-shirts',
    copy: 'Build your own palette of deep color and star-like flecks.' },
  { title: 'Peace Sign Designs', product: 'shirt', design: 'peace-signs', photo: 'gallery-007', shop: 't-shirts',
    copy: 'Put peace at the center of an original shirt in colors you choose.' },
  { title: 'Hoodies', product: 'hoodie', design: 'spiral', photo: 'gallery-020', shop: 'hoodies',
    copy: 'Commission a hoodie with a signature design that carries color across the front and sleeves.' },
  { title: 'Long-Sleeve Shirts', product: 'long-sleeve', design: 'hearts', photo: 'gallery-014', expansionPhoto: 'gallery-add-082', shop: 'long-sleeve-shirts',
    copy: 'Start with your favorite colors and give Andrew more room to carry them down the sleeves.' },
  { title: 'Dresses', product: 'dress', design: 'hearts', photo: 'gallery-057', expansionPhoto: 'gallery-add-051', shop: 'dresses',
    copy: 'Make your colors the focus of a handcrafted dress, with a heart design if you like.' },
  { title: 'Matching Couples Collections', product: matchingHearts.id, design: 'hearts', photo: 'gallery-036', collectionPage: '/matching-couples/',
    copy: 'Choose two pieces that belong together, like split-heart shirts in a shared palette.' },
  { title: 'Matching Family Collections', product: 'overalls', collection: 'family', photo: 'gallery-003',
    copy: 'Coordinate handcrafted overalls in a family palette with sizes for each person.' },
  { title: 'Custom Group Orders', product: 'group', design: 'mr-charlie', photo: 'gallery-050',
    copy: 'Bring a group together with a shared design and the colors that suit your occasion.' },
  { title: 'Christian-Inspired Creations', product: 'faith', photo: 'gallery-067', shop: 'christian-inspired-creations',
    copy: 'Commission wearable art inspired by your faith, with colors and details meaningful to you.' },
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
  for (const key of ['product', 'design', 'photo', 'collection']) {
    if (selection[key]) query.set(key, selection[key]);
  }
  return query.size ? `/custom/?${query}` : '/custom/';
}

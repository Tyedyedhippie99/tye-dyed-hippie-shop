import { portfolioCopy } from './content/portfolio-copy.mjs';

export const portfolioCategories = [
  { slug: 't-shirts', name: 'T-shirts', shop: 't-shirts',
    description: 'Here are some shirts I’ve made, from little peace signs and hearts to star fields and big bands of color.' },
  { slug: 'long-sleeve', name: 'Long-sleeve', shop: 'long-sleeve-shirts',
    description: 'I like taking a pattern across the chest and seeing where it travels down the sleeves.' },
  { slug: 'hoodies', name: 'Hoodies', shop: 'hoodies',
    description: 'See where I’ve carried Galaxy colors and rainbows across hoods, sleeves and zip fronts.' },
  { slug: 'overalls', name: 'Overalls', shop: 'overalls',
    description: 'I put color everywhere on my overalls, from the bib all the way down both legs.' },
  { slug: 'pants', name: 'Pants',
    description: 'Each leg gives me space to play with colors, winding lines and shapes.' },
  { slug: 'dresses', name: 'Dresses', shop: 'dresses',
    description: 'See how I let hearts, spirals and geode patterns follow the shape of the dress.' },
  { slug: 'matching-sets', name: 'Matching Sets',
    description: 'I’ve made matching sets that share a whole heart and others that share the colors of a little galaxy.' },
  { slug: 'bedding', name: 'Bedding', shop: 'bedding-and-sheet-sets',
    description: 'I get a lot of room to play on a bed. I can carry the colors in the sheets right over to the pillowcases.' },
  { slug: 'textiles', name: 'Textiles', shop: 'tapestries',
    description: 'Here’s what happens when I give rainbow rings and scalloped shapes a big piece of fabric to spread out on.' },
  { slug: 'faith', name: 'Faith-inspired creations', shop: 'christian-inspired-creations',
    description: 'My faith inspires some of the pieces I make, like the golden cross at the center of these rainbow rings.' },
  { slug: 'tank-tops', name: 'Sleeveless Tops', description: 'I love how a bold design can take up the whole front of a sleeveless top.' },
  { slug: 'sweatshirts', name: 'Sweatshirts', description: 'I carry the color across the front and out onto the sleeves of my sweatshirts.' },
  { slug: 'baby', name: 'Baby One-Pieces', description: 'I can fit a whole lot of color on even the smallest one-piece.' },
  { slug: 'specialty-clothing', name: 'Other Wearable Art', description: 'I’ve tried TYE DYE on button-ups and a few other garments, too.' },
];

export function groupPhotos(photos, { expandedBedding = false } = {}) {
  const entries = new Map();
  for (const original of photos) {
    const photo = expandedBedding && original.id === 'gallery-070' ? {
      ...original, group: 'bedding-cool-rainbow', position: 1, collection: 'complete-set',
      title: 'Cool-Rimmed Rainbow Bedding with Pillowcases',
    } : original;
    const id = photo.group || photo.id;
    if (!entries.has(id)) {
      const copy = portfolioCopy[id];
      entries.set(id, {
        id,
        category: photo.category,
        title: copy?.title || photo.title,
        description: copy?.description,
        customTitle: Boolean(copy),
        photos: [],
      });
    }
    entries.get(id).photos.push(photo);
  }
  return [...entries.values()].map(({ customTitle, ...entry }) => {
    const ordered = entry.photos.some(photo => photo.position) ?
      [...entry.photos].sort((first, second) => (first.position || 0) - (second.position || 0)) : entry.photos;
    return { ...entry, photos: ordered, title: customTitle ? entry.title : ordered[0].title };
  });
}

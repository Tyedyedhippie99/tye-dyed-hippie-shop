export const portfolioCategories = [
  { slug: 't-shirts', name: 'T-shirts', shop: 't-shirts' },
  { slug: 'long-sleeve', name: 'Long-sleeve', shop: 'long-sleeve-shirts' },
  { slug: 'hoodies', name: 'Hoodies', shop: 'hoodies' },
  { slug: 'overalls', name: 'Overalls', shop: 'overalls' },
  { slug: 'pants', name: 'Pants' },
  { slug: 'dresses', name: 'Dresses', shop: 'dresses' },
  { slug: 'matching-sets', name: 'Matching Sets' },
  { slug: 'bedding', name: 'Bedding', shop: 'bedding-and-sheet-sets' },
  { slug: 'textiles', name: 'Textiles', shop: 'tapestries' },
  { slug: 'faith', name: 'Faith-inspired creations', shop: 'christian-inspired-creations' },
];

const groupTitles = new Map([
  ['rainbow-heart-pair', 'Rainbow split-heart shirts'],
  ['red-blue-galaxy', 'Coordinated red and blue galaxy outfit'],
  ['burgundy-bedding', 'Burgundy, turquoise, and navy circular bedding'],
  ['multicolor-heart-pair', 'Multicolor split-heart shirts'],
  ['blue-family', 'Coordinated blue and purple family outfits'],
]);

export function groupPhotos(photos) {
  const entries = new Map();
  for (const photo of photos) {
    const id = photo.group || photo.id;
    if (!entries.has(id)) {
      entries.set(id, {
        id,
        category: photo.category,
        title: groupTitles.get(id) || photo.title,
        photos: [],
      });
    }
    entries.get(id).photos.push(photo);
  }
  return [...entries.values()];
}

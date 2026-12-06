import { portfolioCopy } from './content/portfolio-copy.mjs';

export const portfolioCategories = [
  { slug: 't-shirts', name: 'T-shirts', shop: 't-shirts',
    description: 'Explore Andrew’s TYE DYED shirts, from small peace signs and hearts to star fields and bands of rainbow color.' },
  { slug: 'long-sleeve', name: 'Long-sleeve', shop: 'long-sleeve-shirts',
    description: 'See how Andrew carries each TYE DYE pattern from the chest out across the sleeves.' },
  { slug: 'hoodies', name: 'Hoodies', shop: 'hoodies',
    description: 'Galaxy colors and broad rainbow patterns move across hoods, sleeves, and zip fronts.' },
  { slug: 'overalls', name: 'Overalls', shop: 'overalls',
    description: 'Look for TYE DYE that runs from the bib down both legs, with blue-green rays and star-flecked galaxy color.' },
  { slug: 'pants', name: 'Pants',
    description: 'Each leg gives Andrew room to play with different colors, winding lines, and motifs.' },
  { slug: 'dresses', name: 'Dresses', shop: 'dresses',
    description: 'See how hearts, spirals, and geode patterns follow the shape of Andrew’s TYE DYED dresses.' },
  { slug: 'matching-sets', name: 'Matching Sets',
    description: 'See how split hearts come together across two shirts and how shared galaxy colors connect a shirt and overalls.' },
  { slug: 'bedding', name: 'Bedding', shop: 'bedding-and-sheet-sets',
    description: 'Andrew’s large-scale TYE DYE patterns carry from bed coverings into coordinating pillowcases.' },
  { slug: 'textiles', name: 'Textiles', shop: 'tapestries',
    description: 'See tightly spaced rainbow rings, broad concentric bands, and a scalloped mandala on larger pieces of fabric.' },
  { slug: 'faith', name: 'Faith-inspired creations', shop: 'christian-inspired-creations',
    description: 'A golden cross at the center of rainbow rings brings faith and TYE DYE together.' },
];

export function groupPhotos(photos) {
  const entries = new Map();
  for (const photo of photos) {
    const id = photo.group || photo.id;
    if (!entries.has(id)) {
      const copy = portfolioCopy[id];
      entries.set(id, {
        id,
        category: photo.category,
        title: copy?.title || photo.title,
        description: copy?.description,
        photos: [],
      });
    }
    entries.get(id).photos.push(photo);
  }
  return [...entries.values()];
}

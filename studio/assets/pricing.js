export const shippingMessage = 'All prices are plus shipping. I’ll confirm your shipping costs along with your personalized order details before I begin creating your artwork.';
export const paymentHeadline = 'No Deposits. No Upfront Payment. See Your Finished Creation Before You Pay.';
export const surpriseModes = Object.freeze({
  imagination: 'Let My Imagination Run Wild!',
  relationship: 'How Well Does the Hippie Know You?',
});

const apparelSizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];
const shirtDesigns = { standard: 0, hearts: 0, spiral: 0, 'lost-universe': 0, 'lost-universe-stars': 500,
  'mr-charlie': 1000, 'smiley-face': 1000, 'peace-signs': 1000, ripple: 1500 };
const shirts = base => ({ base, designs: shirtDesigns, sizes: apparelSizes, surcharges: { '4XL': 1000 } });
const custom = { base: null, sizeMode: 'custom', designs: { 'artist-choice': 0 } };
const quote = (name, range) => ({ name, ...custom, quote: range });
const variant = (id, name, rule = {}) => ({ id, name, ...rule });
export const defaultPricing = {
  designs: { 'artist-choice': 'Discuss my design with Andrew', standard: 'Standard TYE DYE', hearts: 'Hearts',
    spiral: 'Spiral', 'lost-universe': 'Lost Universe without stars', 'lost-universe-stars': 'Lost Universe with white stars',
    'mr-charlie': 'Mr. Charlie', 'smiley-face': 'Smiley Face', 'peace-signs': 'Peace Sign', ripple: 'Ripple', galaxy: 'Galaxy' },
  products: {
    bedding: { name: 'Custom TYE DYED Bedding', variants: [
      variant('complete-set', 'Complete bedding set', { base: 0, sizes: ['Twin', 'Twin XL', 'Full', 'Queen', 'King', 'California King'],
        sizePrices: { Twin: 15000, 'Twin XL': 16000, Full: 17500, Queen: 17500, King: 20000, 'California King': 22500 },
        includes: { Twin: 1, 'Twin XL': 1, Full: 2, Queen: 2, King: 2, 'California King': 4 },
        designs: { spiral: 0, 'mr-charlie': 10000 } }),
      variant('pillowcases', 'Matching pillowcase pair', { base: 5000, sizeMode: 'none', designs: { 'artist-choice': 0 }, unit: 'pair' }),
    ] },
    overalls: { name: 'Custom TYE DYED Overalls', base: 10000, sizes: apparelSizes, limitedSizes: ['4XL'],
      surcharges: { '4XL': 2500 }, designs: { standard: 0, 'lost-universe-stars': 2500 }, variants: [
        variant('individual', 'Individual overalls'), variant('couples', 'Matching couples overalls'),
        variant('family', 'Matching family overalls'), variant('group', 'Group overalls'),
      ] },
    shirt: { name: 'Custom Short-Sleeve T-Shirt', ...shirts(3500) },
    'long-sleeve': { name: 'Custom Long-Sleeve T-Shirt', ...shirts(4000) },
    'tank-top': { name: 'Custom Tank Top', ...shirts(3500), limitedSizes: ['4XL'] },
    'two-hearts-become-one': { name: 'Two Hearts Become One', sizeMode: 'pair', unit: 'pair', sizes: apparelSizes,
      surcharges: { '4XL': 1000 }, designs: { hearts: 0 }, variants: [
        variant('short-sleeve', 'Short-sleeve shirt pair', { base: 7000 }), variant('long-sleeve', 'Long-sleeve shirt pair', { base: 8000 }),
      ] },
    hoodie: { name: 'Custom Hoodie', base: 7500, sizeMode: 'custom', designs: { spiral: 0, 'lost-universe': 0, 'lost-universe-stars': 1500 },
      variants: [variant('pullover', 'Pullover hoodie'), variant('zip-up', 'Zip-up hoodie')] },
    sweatshirt: { name: 'Custom Crewneck Sweatshirt', base: 6500, sizeMode: 'custom',
      designs: { spiral: 0, hearts: 0, 'lost-universe': 0, 'lost-universe-stars': 1500 } },
    dress: quote('Custom TYE DYED Dress', { min: 7500, max: 20000 }),
    'kids-shirt': { name: 'Children’s TYE DYED T-Shirt', ...custom, base: 2000 },
    'baby-one-piece': { name: 'Baby TYE DYED Onesie', ...custom, base: 2000 },
    pants: { name: 'Custom Pants', ...custom, variants: [
      variant('painters', 'Painter’s pants', { base: 7500 }), variant('other-pants', 'Other pant styles'),
    ] },
    shorts: quote('Custom Shorts', { min: 5000 }),
    'button-up': quote('Custom Button-Up Shirt'),
    textile: { ...quote('Custom Tapestry'), sizeMode: 'dimensions' },
    'bucket-hat': quote('Bucket Hat', { min: 5000, pending: true }),
    socks: { ...quote('Custom Socks', { min: 1000, max: 2000, typical: true }), unit: 'pair' },
    'galaxy-request': { ...quote('Galaxy Custom Request'), designs: { galaxy: 0 } },
    couples: quote('Matching Couples Collection'),
    family: quote('Matching Family Collection'),
    group: quote('Custom Group Order'),
    faith: quote('Christian-Inspired Creation'),
    other: quote('Another Custom Creation'),
  },
};
export const moneyUSD = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD',
  minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(cents / 100);

export function priceRule(pricing, productId, variantId = '') {
  const product = Object.hasOwn(pricing.products, productId) ? pricing.products[productId] : null;
  if (!product || product.available === false) return null;
  if (!product.variants?.length) return variantId ? null : product;
  const option = product.variants.find(item => item.id === variantId && item.available !== false);
  return option ? { ...product, ...option } : null;
}

const shirtSleeves = [['shirt', 'Short Sleeve'], ['long-sleeve', 'Long Sleeve']];
export const isSleeveChoiceShirt = product => shirtSleeves.some(([id]) => id === product);

export function shirtSleeveOptions(pricing, design) {
  return shirtSleeves.filter(([id]) => Object.hasOwn(priceRule(pricing, id)?.designs || {}, design));
}

export function priceEstimate(pricing, selection) {
  const { product, variant, design, quantity, size, first, second, counts, extraPairs = 0 } = selection;
  const rule = priceRule(pricing, product, variant);
  if (!rule || !Object.hasOwn(rule.designs || {}, design)) return { error: 'Choose an available product and design.' };
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) return { error: 'Enter a quantity from 1 to 999.' };
  const sizes = (rule.sizes || []).filter(item => !rule.unavailableSizes?.includes(item));
  if (rule.sizes?.length && !sizes.length) return { error: 'No sizes are available for this option.' };
  let requested = [];
  if (rule.sizeMode === 'pair') {
    if (!sizes.includes(first) || !sizes.includes(second)) return { error: 'Choose both shirt sizes.' };
    requested = [[first, quantity], [second, quantity]];
  } else if (counts?.length) {
    if (!counts.every(([item, count]) => sizes.includes(item) && Number.isInteger(count) && count > 0) ||
        counts.reduce((total, [, count]) => total + count, 0) !== quantity) {
      return { error: 'Enter a quantity for each overalls size so they add up to your order quantity.' };
    }
    requested = counts;
  } else if (sizes.length) {
    if (!sizes.includes(size)) return { error: 'Choose an available size.' };
    requested = [[size, quantity]];
  }
  const limited = [...new Set(requested.map(([item]) => item).filter(item => rule.limitedSizes?.includes(item)))];
  const result = { quantity, unit: rule.unit || 'item', limited };
  if (rule.includes) result.pillowcases = rule.includes[size];
  const pillowcases = product === 'bedding' && variant === 'complete-set' ? priceRule(pricing, 'bedding', 'pillowcases') : null;
  if (!Number.isInteger(extraPairs) || extraPairs < 0 || extraPairs > 999 || (extraPairs && !Number.isInteger(pillowcases?.base))) {
    return { error: 'Choose a valid number of additional pillowcase pairs.' };
  }
  if (rule.base === null || rule.base === undefined) return { ...result, quote: rule.quote || {} };
  const base = rule.sizePrices ? rule.sizePrices[size] * quantity : rule.base * quantity;
  const designUpgrade = rule.designs[design] * quantity;
  const sizeSurcharge = requested.reduce((total, [item, count]) => total + (rule.surcharges?.[item] || 0) * count, 0);
  const extras = extraPairs ? extraPairs * pillowcases.base : 0;
  return { ...result, base, designUpgrade, sizeSurcharge, ...(extraPairs ? { extraPairs, extras } : {}),
    subtotal: base + designUpgrade + sizeSurcharge + extras };
}

export function priceLabel(pricing, productId, design = '', variantId = '') {
  const product = pricing.products[productId];
  if (!product || product.available === false) return '';
  const variants = product.variants?.length ? product.variants.map(v => v.id) : [''];
  const rules = (variantId ? [variantId] : variants).map(id => priceRule(pricing, productId, id))
    .filter(rule => rule && (!design || Object.hasOwn(rule.designs, design)) &&
      (!rule.sizes?.length || rule.sizes.some(size => !rule.unavailableSizes?.includes(size))));
  const amounts = [];
  for (const rule of rules) {
    if (rule.base === null || rule.base === undefined) continue;
    const upgrades = design ? [rule.designs?.[design]].filter(Number.isInteger) : Object.values(rule.designs || {});
    const sizes = rule.sizes?.filter(size => !rule.unavailableSizes?.includes(size)) || [];
    for (const upgrade of upgrades) {
      if (rule.sizePrices) amounts.push(...sizes.map(size => rule.sizePrices[size] + upgrade + (rule.surcharges?.[size] || 0)));
      else if (sizes.length) amounts.push(...sizes.map(size => rule.base + upgrade + (rule.surcharges?.[size] || 0) * (rule.sizeMode === 'pair' ? 2 : 1)));
      else if (!rule.sizes?.length) amounts.push(rule.base + upgrade);
    }
  }
  if (amounts.length) {
    const min = Math.min(...amounts);
    const max = Math.max(...amounts);
    const unit = rules.every(rule => rule.unit === 'pair') ? ' per pair' : '';
    return min === max ? moneyUSD(min) + unit : `${moneyUSD(min)}–${moneyUSD(max)}${unit}`;
  }
  const rule = rules.find(item => item.base == null);
  if (!rule) return '';
  const { min, max, pending, typical } = rule.quote || {};
  if (pending && min) return `${moneyUSD(min)} pending final confirmation`;
  if (typical && min && max) return `Typically ${moneyUSD(min)}–${moneyUSD(max)} per pair`;
  return min ? `Starting at ${moneyUSD(min)} — Request a Custom Quote` : 'Request a Custom Quote';
}

const slug = /^[a-z\d]+(?:-[a-z\d]+)*$/;
const sizePattern = /^[^\u0000-\u001f]{1,32}$/;
const plain = value => value && typeof value === 'object' && !Array.isArray(value);
const amount = value => Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000;
const label = value => typeof value === 'string' && value.trim() && value.length <= 100;
const identifier = id => slug.test(id) && id.length <= 60 && id !== 'constructor' && id !== 'prototype';

export function validatePricing(book) {
  if (!plain(book?.products) || !plain(book?.designs) || !Object.keys(book.products).length ||
      Object.keys(book.products).length > 120 || Object.keys(book.designs).length > 100) return 'Add valid products and designs.';
  for (const [id, name] of Object.entries(book.designs)) {
    if (!identifier(id) || !label(name)) return 'Each design needs a unique ID and a name.';
  }
  for (const [id, product] of Object.entries(book.products)) {
    if (!identifier(id) || !plain(product) || !label(product.name) ||
        (product.variants !== undefined && (!Array.isArray(product.variants) || product.variants.length > 20))) return 'Check the product names and options.';
    const variants = product.variants?.length ? product.variants : [product];
    const ids = variants.map(variant => variant?.id);
    if (product.variants?.length && (new Set(ids).size !== ids.length ||
        variants.some(variant => !identifier(variant?.id || '') || !label(variant.name)))) return `Check the options for ${product.name}.`;
    for (const variant of variants) {
      const rule = { ...product, ...variant };
      const sizes = rule.sizes || [];
      const valid = (rule.base == null || amount(rule.base)) && plain(rule.designs) && Object.keys(rule.designs).length &&
        Object.entries(rule.designs).every(([key, price]) => Object.hasOwn(book.designs, key) && amount(price)) &&
        [undefined, 'listed', 'custom', 'none', 'pair', 'dimensions'].includes(rule.sizeMode) &&
        [undefined, 'item', 'pair'].includes(rule.unit) &&
        Array.isArray(sizes) && sizes.length <= 32 && sizes.every(item => typeof item === 'string' && sizePattern.test(item)) &&
        new Set(sizes).size === sizes.length &&
        ['limitedSizes', 'unavailableSizes'].every(key => rule[key] === undefined ||
          (Array.isArray(rule[key]) && rule[key].every(item => sizes.includes(item)))) &&
        ['sizePrices', 'surcharges', 'includes'].every(key => rule[key] == null ||
          (plain(rule[key]) && Object.entries(rule[key]).every(([size, price]) => sizes.includes(size) && amount(price)))) &&
        (!rule.sizePrices || sizes.every(size => Object.hasOwn(rule.sizePrices, size))) &&
        (!rule.quote || (plain(rule.quote) && (rule.quote.min === undefined || amount(rule.quote.min)) &&
          (rule.quote.max === undefined || (amount(rule.quote.max) && rule.quote.max >= (rule.quote.min || 0)))));
      if (!valid || (rule.sizeMode === 'pair' && !sizes.length)) return `Check prices, sizes and designs for ${variant.name}.`;
    }
  }
  return null;
}

export function priceRows(book, productId, designFilter = '', variantFilter = '') {
  const product = Object.hasOwn(book.products, productId) ? book.products[productId] : null;
  if (!product || product.available === false) return [];
  const rows = [];
  for (const variant of product.variants?.length ? product.variants : [{ id: '' }]) {
    if (variantFilter && variant.id !== variantFilter) continue;
    const rule = priceRule(book, productId, variant.id);
    if (!rule) continue;
    const sizes = (rule.sizes || []).filter(size => !rule.unavailableSizes?.includes(size));
    if (rule.sizes?.length && !sizes.length) continue;
    const prefix = variant.id ? variant.name + ' · ' : '';
    if (rule.base == null) {
      if (!designFilter || Object.hasOwn(rule.designs, designFilter)) {
        const range = rule.quote?.min && rule.quote?.max && !rule.quote.typical
          ? ` (${moneyUSD(rule.quote.min)}–${moneyUSD(rule.quote.max)})` : '';
        rows.push([variant.name || product.name, priceLabel(book, productId, '', variant.id) + range]);
      }
      continue;
    }
    const designs = Object.keys(rule.designs).filter(id => !designFilter || id === designFilter);
    for (const design of designs) {
      if (rule.sizePrices) {
        for (const size of sizes) {
          const count = rule.includes?.[size];
          rows.push([`${book.designs[design]} · ${size}${count ? ` (${count} pillowcase${count === 1 ? '' : 's'})` : ''}`,
            moneyUSD(rule.sizePrices[size] + rule.designs[design] + (rule.surcharges?.[size] || 0))]);
        }
      } else {
        const suffix = rule.unit === 'pair' ? ' per pair' : productId === 'overalls' ? ' per pair of overalls' : '';
        const base = rule.base + rule.designs[design];
        const name = prefix && Object.keys(rule.designs).length === 1 && ['hearts', 'artist-choice'].includes(design)
          ? variant.name : prefix + (design === 'artist-choice' ? product.name : book.designs[design]);
        const notes = [...new Set(sizes.map(size => rule.surcharges?.[size]).filter(Boolean))].map(change => {
          const matching = sizes.filter(size => rule.surcharges?.[size] === change).join(', ');
          return `+${moneyUSD(change)} ${rule.sizeMode === 'pair' ? 'per ' : ''}${matching}${rule.sizeMode === 'pair' ? ' shirt' : ''}`;
        });
        rows.push([name, moneyUSD(base) + suffix + (notes.length ? ' · ' + notes.join(' · ') : '')]);
      }
    }
  }
  return rows;
}

export function signaturePrices(book, design) {
  return Object.entries(book.products).flatMap(([id, item]) => {
    const rows = priceRows(book, id, design);
    return rows.map(row => [item.name + ' · ' + row[0], row[1]]);
  });
}

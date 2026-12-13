import { studio, categories, products, gallery } from './content/store.mjs';
import { defaultPricing, isSleeveChoiceShirt, paymentHeadline, priceLabel, priceRows, shippingMessage, shirtSleeveOptions, signaturePrices, surpriseModes } from './assets/pricing.js';
import { artistJourney } from './content/artist-journey.mjs';
import { designsWithPhotos, paymentMessage, storefrontPhotos } from './content/designs.mjs';
import { portfolioCopy } from './content/portfolio-copy.mjs';
import { artistChoice, flagships, handcrafted, heartPairName, matchingHearts, orderLink, overallsSizes, paymentTiming, photoSelection, salesMessage, sizingConfirmation, storefrontOffers } from './content/storefront.mjs';
import { customOrderPath, shareTools } from './assets/share-markup.js';
import { socialHeight, socialWidth } from './assets/social-preview.js';
import { bargainStock, shopPath, stockFrom, stockPath, stockTypes } from './assets/shop-stock.js';
import { coverOf as designCover, offerId, offerPath, photoSharePath, shareCatalog, shareOrderLink } from './content/sharing.mjs';
import { groupPhotos, portfolioCategories } from './portfolio.mjs';

const escape = (value = '') => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

const icons = {
  spiral: '<path d="M12 11.5c2.8-2.3 5.2 2.6 1.5 4.3-4.8 2.2-8-3.5-4.8-7 3.7-4 10.4-1.1 10.9 4.3.6 6.6-6.4 10.3-12 7C1.9 16.8 2.7 8 7.5 4.6c3.3-2.4 8-2.4 11.5 0"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  sparkle: '<path d="M12 2c0 6.4 3.6 10 10 10-6.4 0-10 3.6-10 10 0-6.4-3.6-10-10-10 6.4 0 10-3.6 10-10Z"/>',
  sparkles: '<path d="M10 4c0 4-2 6-6 6 4 0 6 2 6 6 0-4 2-6 6-6-4 0-6-2-6-6Zm8 10v7m-3.5-3.5h7M18 3v5m-2.5-2.5h5"/>',
  bag: '<path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
  heart: '<path d="M20.8 8.5c0 4.1-8.8 10.4-8.8 10.4S3.2 12.6 3.2 8.5a4.5 4.5 0 0 1 8.8-1.1 4.5 4.5 0 0 1 8.8 1.1Z"/>',
  camera: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3V9Z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};

const icon = (name, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const route = path => `/${path ? `${path}/` : ''}`;
const label = (text, symbol = 'sparkle') => `<p class="eyebrow">${icon(symbol, 15)}${escape(text)}</p>`;
const button = (text, url, variant = '', symbol = 'arrow', accessibleName) =>
  `<a class="button ${variant}" href="${escape(url)}"${accessibleName ? ` aria-label="${escape(accessibleName)}"` : ''}>${escape(text)}${icon(symbol, 18)}</a>`;
const textLink = (text, url, accessibleName) => `<a class="text-link" href="${escape(url)}"${accessibleName ? ` aria-label="${escape(accessibleName)}"` : ''}>${escape(text)}${icon('arrow', 17)}</a>`;
const shopBrowseLinks = (extra = '') => `<nav class="product-shop-links" aria-label="Continue shopping">
  <a class="back-link" href="${shopPath}">Available Now</a><a class="back-link" href="${stockPath(bargainStock)}">Bargain Bin</a>${extra}
</nav>`;

const nav = [
  ['Bedding', 'bedding'], ['Overalls', 'overalls'], ['Signature Designs', 'designs'], ['Available Now', 'shop'], ['Gallery', 'gallery'], ['My Art in Action', 'my-art-in-action'], ['Meet the Hippie', 'artist'], ['Giving', 'giving'],
];
const navLinks = active => nav.map(([text, path]) =>
  `<a href="${route(path)}"${active === path ? ' aria-current="page"' : ''}>${text}</a>`).join('');

const wordmark = () => `<a class="wordmark" href="/" aria-label="${studio.name} home">
  <span class="brand-mark">${icon('spiral', 26)}</span>
  <span>TYE DYED<strong>HIPPIE</strong></span>
</a>`;

function header(active) {
  return `<header class="site-header">
    <div class="shell header-row">
      ${wordmark()}
      <nav class="navigation" id="site-nav" aria-label="Main navigation">${navLinks(active)}</nav>
      ${button('Custom Creations', '/custom/', 'header-action', 'sparkles')}
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" hidden>${icon('menu', 20)}<span>Menu</span></button>
    </div>
  </header>`;
}

function footer() {
  return `<footer class="site-footer">
    <div class="shell">
      <div class="footer-main"><div>${wordmark()}<p>${studio.slogan}</p><span class="footer-signoff">Peace and love, Andrew</span></div>
      <nav aria-label="Footer navigation">${navLinks('')}<a href="${stockPath(bargainStock)}">Bargain Bin</a><a href="/custom/">Custom Creations</a></nav>
      ${studio.socialLinks.length ? `<nav aria-label="Social media">${studio.socialLinks.map(link =>
        `<a href="${escape(link.url)}">${escape(link.name)}</a>`).join('')}</nav>` : ''}</div>
      <div class="footer-note">${icon('heart', 16)} <span>${studio.message}</span></div>
    </div>
  </footer>`;
}

function audioControl() {
  if (!studio.soundtrack) return '';
  const { title, src } = studio.soundtrack;
  return `<aside class="soundtrack" aria-label="Optional studio soundtrack"><label for="studio-audio">${escape(title)}</label>
    <audio id="studio-audio" controls preload="none" src="${escape(src)}"></audio></aside>`;
}

export function layout({ title, description, path, active, body, image, structuredData, script, module, sharing, imageAlt, socialProduct,
  socialPreview, socialTitle, noIndex, canonicalPath = path, socialPath = canonicalPath }, { launch = false } = {}) {
  const fullTitle = title === studio.name ? `${title} | Handmade TYE DYE & Wearable Art` : `${title} | ${studio.name}`;
  const canonical = new URL(canonicalPath, studio.origin).href;
  const socialImage = socialPreview || image ? new URL(socialPreview || image, studio.origin).href : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#fff8ef">
  ${launch && !noIndex && !path.startsWith('/owner/') && path !== '/404.html' ? '' : '<meta name="robots" content="noindex, nofollow">'}
  <title>${escape(fullTitle)}</title>
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${escape(canonical)}">
  <meta property="og:site_name" content="${studio.name}">
  <meta property="og:title" content="${escape(socialTitle || fullTitle)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${escape(new URL(socialPath, studio.origin).href)}">
  <meta property="og:type" content="${structuredData || socialProduct ? 'product' : 'website'}">
  ${socialImage ? `<meta property="og:image" content="${escape(socialImage)}">` : ''}
  ${socialPreview ? `<meta property="og:image:width" content="${socialWidth}"><meta property="og:image:height" content="${socialHeight}"><meta property="og:image:type" content="image/jpeg">` : ''}
  ${socialImage && imageAlt ? `<meta property="og:image:alt" content="${escape(imageAlt)}">` : ''}
  ${socialProduct || ''}
  <meta name="twitter:card" content="${socialImage ? 'summary_large_image' : 'summary'}">
  <meta name="twitter:title" content="${escape(socialTitle || fullTitle)}">
  <meta name="twitter:description" content="${escape(description)}">
  ${socialImage ? `<meta name="twitter:image" content="${escape(socialImage)}">` : ''}
  ${socialImage && imageAlt ? `<meta name="twitter:image:alt" content="${escape(imageAlt)}">` : ''}
  <link rel="stylesheet" href="/assets/styles.css?v=8">
  <script src="/assets/site.js?v=2" defer></script>
  ${sharing || body.includes('data-share-id') || body.includes('data-live-listings') ? '<script type="module" src="/assets/sharing.js?v=5"></script>' : ''}
  ${body.includes('data-price-') || body.includes('data-signature-pricing') ? '<script type="module" src="/assets/pricing-display.js"></script>' : ''}
  ${script ? `<script src="/assets/${script}" defer></script>` : ''}
  ${module ? `<script type="module" src="/assets/${module}"></script>` : ''}
  ${structuredData ? `<script type="application/ld+json">${JSON.stringify(structuredData).replaceAll('<', '\\u003c')}</script>` : ''}
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>
  ${header(active)}
  <main id="main" tabindex="-1"${sharing ? ` data-track-listing="${escape(sharing)}"` : ''}>${body}</main>
  ${footer()}
</body>
</html>`;
}

function emptyState(title, copy, symbol, action = '') {
  return `<div class="empty-state"><span class="empty-mark">${icon(symbol, 28)}</span>
    <div><h3>${title}</h3><p>${copy}</p>${action}</div></div>`;
}

const gridSizes = '(max-width: 440px) calc(100vw - 36px), (max-width: 760px) calc((100vw - 52px) / 2), min(31vw, 400px)';
const portraitSizes = '(max-width: 760px) calc(100vw - 36px), min(47vw, 620px)';

function mediaAsset(item, { eager = false, priority = false, sizes = gridSizes } = {}) {
  if (item.type === 'video') {
    return `<video controls playsinline preload="none" aria-label="${escape(item.alt)}"${item.poster ? ` poster="${escape(item.poster)}"` : ''}>
      <source src="${escape(item.src)}"${item.format ? ` type="${escape(item.format)}"` : ''}>
      ${item.captions ? `<track kind="captions" src="${escape(item.captions)}" srclang="en" label="English">` : ''}
      <a href="${escape(item.src)}">Open video</a></video>`;
  }
  const sources = item.variants?.length ? [
    ...item.variants, { src: item.src, width: item.width },
  ].map(variant => `${escape(variant.src)} ${variant.width}w`).join(', ') : '';
  return `<img src="${escape(item.src)}"${sources ? ` srcset="${sources}" sizes="${sizes}"` : ''} alt="${escape(item.alt)}" width="${item.width}" height="${item.height}" loading="${eager ? 'eager' : 'lazy'}"${priority ? ' fetchpriority="high"' : ''} decoding="async">`;
}

function mediaGallery(items, options) {
  return `<div class="media-grid">${items.map(item => `<figure>${mediaAsset(item, options)}${item.caption || item.order
    ? `<figcaption>${item.caption ? `<p>${escape(item.caption)}</p>` : ''}${item.order ? textLink(item.order.button, orderLink(item.order)) : ''}</figcaption>` : ''}</figure>`).join('')}</div>`;
}

const productPath = product => route(`shop/piece/${product.slug}`);
const productPrice = product => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: product.currency,
}).format(product.priceMinor / 100);

function productCards(items) {
  return `<div class="product-grid">${items.map(product => `<article class="product-card" data-listing-stock="${stockFrom(product.categories.includes(bargainStock) ? bargainStock : '')}">
    <a href="${productPath(product)}">${mediaAsset(product.photos[0])}<div class="product-card-copy">
    <h3>${escape(product.name)}</h3><p>${product.status === 'sold' ? 'Sold' : productPrice(product)}</p></div></a>
  </article>`).join('')}</div>`;
}

const available = products.filter(product => product.status === 'available' && product.quantity > 0);
const sold = products.filter(product => product.status === 'sold');
const artwork = gallery.filter(item => item.published);
const paragraphs = values => values.map(value => `<p>${escape(value)}</p>`).join('');
const galleryPath = entry => route(`gallery/piece/${entry.id}`);
const archiveNotice = 'These are pieces I’ve made before. Take inspiration for your own creation. The pieces pictured are unavailable for purchase.';

function portfolioCards(entries) {
  return `<div class="portfolio-grid">${entries.map(entry => {
    const cover = entry.cover || entry.photos[0];
    const headingId = `card-${cover.id}`;
    return `<article class="portfolio-card"><a href="${galleryPath(entry)}" aria-labelledby="${headingId}">
      ${mediaAsset(cover)}
      <div class="portfolio-card-copy"><h3 id="${headingId}">${escape(entry.title)}</h3>
        ${entry.photos.length > 1 ? `<p>${entry.photos.length} photos</p>` : ''}</div>
    </a><div class="portfolio-order">${textLink('Order From This Photo', shareOrderLink({ id: 'art:' + cover.id }, cover.id),
      `Order From This Photo — ${entry.title}`)}</div></article>`;
  }).join('')}</div>`;
}

function storyCard(kind, heading, copy, action, url, photo) {
  return `<article class="story-card story-${kind}">
    ${photo ? `<a class="story-photo" href="${url}">${mediaAsset(photo, { sizes: portraitSizes })}</a>` : ''}
    <div class="story-content"><h2>${heading}</h2><p>${copy}</p>
    ${textLink(action, url)}</div>
  </article>`;
}

function testimonials() {
  if (!studio.testimonials.length) return '';
  return `<section class="shell home-section" aria-labelledby="testimonials"><h2 id="testimonials">From the Community</h2><div class="media-grid">
    ${studio.testimonials.map(item => `<figure class="quote"><blockquote>“${escape(item.quote)}”</blockquote><figcaption>${escape(item.name)}</figcaption></figure>`).join('')}
  </div></section>`;
}

function madeToOrder() {
  return `<p class="made-to-order">${icon('sparkle', 14)} Individually made to order</p>`;
}

function priceBadge(product, design = '', option = '') {
  const copy = priceLabel(defaultPricing, product, design, option);
  return `<p class="product-price" data-price-badge="${escape(product)}" data-design="${escape(design)}" data-variant="${escape(option)}"${copy ? '' : ' hidden'}>${escape(copy)}${copy && copy !== 'Request a Custom Quote' ? ' · USD, plus shipping' : ''}</p>`;
}

function priceTable(rows, attributes) {
  return `<table class="price-table" ${attributes}${rows.length ? '' : ' hidden'}><tbody>
    ${rows.map(([name, price]) => `<tr><th scope="row">${escape(name)}</th><td>${escape(price)}</td></tr>`).join('')}
  </tbody></table>`;
}

function pricingPage(photos) {
  return `${pageIntro('', 'Custom Pricing', 'See something you love? I would love to make one special for you!', 'sparkles')}
    <section class="shell inner-section">
      <p>${shippingMessage}</p>
      <div class="pricing-directory" data-price-directory>${Object.entries(defaultPricing.products).map(([id, product]) => {
        const offer = storefrontOffers.find(item => item.product === id);
        const flagship = flagships.find(item => item.id === id);
        const image = photos.get(offer?.expansionPhoto) || photos.get(offer?.photo || flagship?.photoIds[0]);
        return `<section class="price-directory-card" data-product-id="${id}" data-listing-path="${offerPath({ product: id })}">
          ${image ? mediaAsset(image) : ''}<h2>${escape(product.name)}</h2>
          ${priceTable(priceRows(defaultPricing, id), '')}
          ${button('View Custom Options', offerPath({ product: id }), 'secondary')}
        </section>`;
      }).join('')}</div>
    </section>`;
}

function flagshipSelection(collection, photo) {
  const inspiration = photoSelection(photo);
  return { ...photoSelection(photo, { product: collection.id,
    collection: collection.option || (collection.id !== 'bedding' && inspiration.product === collection.id && inspiration.collection) || collection.collection }), listing: 'collection:' + collection.id };
}

function flagshipCard(collection, photo, companion) {
  const path = route(collection.id);
  return `<article class="flagship-card flagship-${collection.id}">
    ${photo ? `<a class="flagship-photo${companion ? ' with-companion' : ''}" href="${path}" aria-label="Explore ${escape(collection.title)}">
      ${mediaAsset(photo, { sizes: portraitSizes })}
      ${companion ? mediaAsset(companion, { sizes: '(max-width: 760px) 44vw, min(23vw, 300px)' }) : ''}
    </a>` : ''}
    <div class="flagship-copy">
      ${madeToOrder()}
      <h3><a href="${path}">${escape(collection.title)}</a></h3>
      ${priceBadge(collection.id, '', collection.option || collection.collection)}
      <p><strong>${escape(collection.subtitle)}</strong> ${escape(collection.description)}</p>
      <div class="storefront-actions">${button(collection.button, orderLink(flagshipSelection(collection, photo)))}
        ${textLink('Explore the collection', path)}</div>
    </div>
  </article>`;
}

function shirtOrderButtons(selection) {
  if (!isSleeveChoiceShirt(selection.product)) return '';
  return shirtSleeveOptions(defaultPricing, selection.design).map(([product, sleeve]) =>
    button(`Order ${sleeve}`, orderLink({ ...selection, product }), product === selection.product ? '' : 'secondary')).join('');
}

function offerCard(offer, photo) {
  const selection = { ...photoSelection(photo, offer), listing: 'offer:' + offerId(offer) };
  const quote = priceLabel(defaultPricing, offer.product, offer.design, offer.collection).includes('Quote');
  const action = quote ? 'Request a Custom Quote' : 'Order Now';
  const shirtActions = shirtOrderButtons(selection);
  return `<article class="order-card">
    ${photo ? `<a class="order-card-photo" href="${offerPath(offer)}" aria-label="View ${escape(offer.title)}">${mediaAsset(photo)}</a>` : ''}
    <div class="order-card-copy">${madeToOrder()}<h3><a href="${offerPath(offer)}">${escape(offer.title)}</a></h3>
      ${priceBadge(offer.product, offer.design, offer.collection)}<p>${escape(offer.copy)}</p>
      ${shirtActions ? `<div class="storefront-actions">${shirtActions}</div>`
        : button(action, orderLink(selection), 'card-order', 'arrow', `${action} — ${offer.title}`)}
      ${textLink(offer.collectionPage ? 'Explore Matching Couples' : 'View details', offer.collectionPage || offerPath(offer))}</div>
  </article>`;
}

function flagshipPage(collection, photos, additionalEntries, lead, share) {
  const first = lead || photos[0];
  const otherPhotos = photos.filter(photo => photo !== first);
  return `${pageIntro('Individually Made to Order', collection.title, `${collection.subtitle} ${collection.description}`, 'sparkles', {
    photo: first, action: button(collection.button, orderLink(flagshipSelection(collection, first))),
    photoAction: textLink('Order using this photo', orderLink(flagshipSelection(collection, first))),
    tone: collection.id,
  })}
    <section class="shell inner-section flagship-detail" aria-labelledby="collection-order">
      <div class="writing-grid collection-guide">
        <div class="prose"><h2 id="collection-order">${collection.id === 'bedding' ? 'Build Your Bedding Set' : 'Make Your Overalls Your Own'}</h2>
          <p>${escape(collection.details)}</p>
          <p>${handcrafted}</p>
          ${paymentGuidance()}
          ${shareTools(share)}
        </div>
        <section class="sizing-chart" aria-label="Product prices and sizing">
          <h3>Prices in USD, plus shipping</h3>
          ${priceTable(priceRows(defaultPricing, collection.id, '', collection.id === 'overalls' ? 'individual' : ''),
            `data-price-table="${collection.id}"${collection.id === 'overalls' ? ' data-price-variant="individual"' : ''}`)}
          ${collection.id === 'overalls' ? overallsSizing('overalls-page-sizing') : '<p>Each complete set includes a fitted sheet, a flat sheet and the pillowcases listed for its size.</p>'}
        </section>
      </div>
      ${otherPhotos.length ? `<section class="collection-examples" aria-labelledby="collection-examples">
        <h2 id="collection-examples">Find Your Inspiration</h2><p class="archive-notice">${archiveNotice}</p>
        <div class="portfolio-grid">${otherPhotos.map(photo => `<figure class="design-card">${mediaAsset(photo)}
          <figcaption>${textLink('Order using this photo', orderLink(flagshipSelection(collection, photo)), `Order using this photo — ${photo.alt}`)}</figcaption></figure>`).join('')}</div>
      </section>` : ''}
      ${additionalEntries.length ? `<section class="collection-examples" aria-labelledby="expanded-examples">
        <h2 id="expanded-examples">${collection.id === 'bedding' ? 'Complete Sets and Sheet Views' : 'More Ways to Wear Overalls'}</h2>
        <p class="archive-notice">${archiveNotice}</p>${portfolioCards(additionalEntries)}
      </section>` : ''}
    </section>`;
}

const heartOrder = photo => orderLink({ ...photoSelection(photo, { product: matchingHearts.id }), listing: 'collection:matching-couples' });

function heartFeature(photos, showAll = false, share) {
  const examples = matchingHearts.examples.map(example => ({
    ...example, photos: example.photos.flatMap(([id, caption]) => photos.has(id) ? [{ ...photos.get(id), caption }] : []),
  })).filter(example => example.photos.length);
  const worn = examples.find(example => example.photos[0].category === 'customers');
  const flat = examples.find(example => example.photos[0].id === 'gallery-add-100') ||
    examples.find(example => example !== worn);
  const lead = worn?.photos[0] || flat?.photos[0];
  const render = (photos, className = '') => `<div class="heart-examples ${className}">${photos.map(photo => `<figure>
    ${mediaAsset(photo, { sizes: portraitSizes })}<figcaption><p>${escape(photo.caption)}</p>
    ${textLink('Use this photo as inspiration', heartOrder(photo), `Use this photo as inspiration — ${photo.alt}`)}</figcaption>
  </figure>`).join('')}</div>`;
  return `<section class="heart-feature" aria-labelledby="two-hearts-title">
    <div class="heart-feature-top${!showAll && worn ? ' with-photo' : ''}">
      <div class="heart-feature-copy">${madeToOrder()}<h2 id="two-hearts-title">${matchingHearts.name}</h2>
        ${priceTable(priceRows(defaultPricing, matchingHearts.id), `data-price-table="${matchingHearts.id}"`)}
        ${paragraphs(matchingHearts.copy)}
        <div class="storefront-actions">${button(matchingHearts.button, heartOrder(lead), 'heart-button', 'heart')}
          ${showAll ? '' : textLink('See more matching shirts', '/matching-couples/#two-hearts-title')}</div>
      </div>
      ${!showAll && worn ? render(worn.photos.slice(0, 1), 'heart-lifestyle') : ''}
    </div>
    ${share ? shareTools(share) : ''}
    ${examples.length ? showAll ? examples.map(example => `<div class="heart-example-group">
      <h3>${escape(example.name)}</h3>${render(example.photos)}</div>`).join('') : flat ? render([...flat.photos].reverse(), 'heart-flat-lays') : '' : ''}
    ${examples.length ? `<p class="archive-notice heart-example-notice">${archiveNotice}</p>` : ''}
  </section>`;
}

function overallsSizing(id, hidden = false) {
  return `<section class="sizing-chart" id="${id}" aria-label="Overalls sizing"${hidden ? ' hidden' : ''}>
    <table><caption>Portwest Overalls Sizing Chart</caption>
      <thead><tr><th scope="col">Requested size</th><th scope="col">Waist (inches)</th></tr></thead>
      <tbody>${overallsSizes.map(size => `<tr><th scope="row">${size.name}</th><td>${size.waist}${
        size.limited ? '<br><strong>Limited availability</strong><br>Subject to personal confirmation' : ''
      }</td></tr>`).join('')}</tbody>
    </table>
    <p>Waist measurements are from the Portwest product packaging.</p>
    <p>${sizingConfirmation}</p>
  </section>`;
}

function paymentGuidance() {
  return `<div class="order-guidance"><p><strong>${paymentHeadline}</strong></p><p>${paymentTiming}</p><p>${shippingMessage}</p></div>`;
}

function artOrderSteps(heading = 'h2') {
  return `<div class="art-order-steps">
    <${heading}>Your Art. Your Way.</${heading}>
    <p><strong>Ordering is as easy as 1, 2, 3!</strong></p>
    <ol><li>Choose your artwork, garment style and size, or let me surprise you.</li>
      <li>I’ll personally handcraft your creation.</li>
      <li>I’ll show you your finished artwork before you pay.</li></ol>
    <p><strong>No deposits. No upfront payment.</strong> Payment is due when your order is completed and ready to ship.</p>
  </div>`;
}

function freshFeature() {
  return `<section class="shell home-section" id="fresh-from-the-dye-table" aria-labelledby="fresh-title">
    <div class="section-heading"><div><h2 id="fresh-title">Fresh From the Dye Table!</h2>
      <p>These are my latest handmade creations, ready to find their new homes. Grab the exact piece you see, or ask me to create something similar especially for you. No two are ever exactly alike!</p></div>
      ${textLink('Shop all available items', shopPath)}</div>
    <div data-live-listings="fresh"><p data-empty-listings role="status">Looking for my latest pieces…</p></div>
  </section>`;
}

function surpriseFeature() {
  return `<section class="shell home-section" id="surprise-me" aria-labelledby="surprise-title">
    <div class="section-heading"><h2 id="surprise-title">Surprise Me, Hippie!</h2></div>
    <p class="surprise-promise"><strong>No deposit. No upfront payment. See your finished artwork before you pay.</strong></p>
    <div class="surprise-grid">
      <article class="surprise-relationship">
        <h3>${surpriseModes.relationship}</h3>
        <p>Have we known each other for a while? Are you one of my longtime customers or Facebook friends? Give me the opportunity to create a tie-dye inspired by what I’ve come to know about you through our friendship, conversations and interactions over the years. Just tell me your size, and let me surprise you with my artistic interpretation of YOU!</p>
        <p>Previous purchases are not required.</p>
        ${button('Make a Surprise Inspired by Me', customOrderPath + '?surprise=relationship', '', 'heart')}
      </article>
      <article>
        <h3>${surpriseModes.imagination}</h3>
        <p>Feeling adventurous? Can’t decide which tie-dye you want? Leave it all up to me! Just tell me your shirt size, and I’ll take it from there. I choose the design, I choose the colors, and my imagination does the rest. Even I might not know what you’re getting until I start grabbing dye bottles! 😂</p>
        ${button('Let Andrew Surprise Me', customOrderPath + '?surprise=imagination', 'secondary', 'sparkles')}
      </article>
    </div>
  </section>`;
}

function songFeature(heading = 'h2') {
  const { title, intro, videoUrl } = studio.song;
  if (!videoUrl) return '';
  const video = new URL(videoUrl);
  if (video.protocol !== 'https:' || video.username || video.password) throw new Error('Use a public HTTPS song video link.');
  return `<section class="song-feature" id="only-a-prayer-away" aria-labelledby="song-title">
    <${heading} id="song-title">${escape(title)}</${heading}>
    <p>${escape(intro)}</p>
    ${button('Watch Only a Prayer Away', video.href)}
  </section>`;
}

function homeShopPhoto(id, title, path, image, alt, height) {
  return `<a class="home-shop-card" href="${escape(path)}" aria-labelledby="${id}">
    <img src="${image}" alt="${escape(alt)}" width="520" height="${height}" decoding="async">
    <span id="${id}">${title}${icon('bag', 18)}</span>
  </a>`;
}

function familyPackages(photos) {
  const indoor = photos.get('gallery-039');
  const outdoor = photos.get('gallery-050');
  if (!indoor || !outdoor) return '';
  const sizes = '(max-width: 640px) calc(100vw - 68px), min(43vw, 575px)';
  return `<section class="shell family-packages" id="family-packages" aria-labelledby="family-packages-title">
    <div class="family-package-photos">
      ${mediaAsset(indoor, { sizes })}
      ${mediaAsset(outdoor, { sizes })}
    </div>
    <div class="family-package-copy">
      ${label('Family Tie-Dye Packages', 'heart')}
      <h2 id="family-packages-title">Let’s Color the Whole Family! 🌈</h2>
      <p>There’s nothing quite like getting the entire family decked out in handmade tie-dyes!</p>
      <p>Whether you want matching designs, coordinated colors or something different for everyone, I’d love to create something special for your family.</p>
      <p class="family-package-discount"><strong>Special family discounts are available for orders of four or more people.</strong> Discounts are negotiated personally with me at the time of ordering.</p>
      <p>Perfect for family vacations, reunions, concerts, festivals, holidays, family photos or just spreading a little color together!</p>
      ${button('Let’s Create Your Family Package!', orderLink({ product: 'family' }))}
    </div>
  </section>`;
}

function home(photos, process, actionPhotos, familySection) {
  const { welcome } = studio;
  const portrait = photos.get('gallery-add-046') || photos.get('gallery-001');
  const hearts = photos.get('gallery-add-113') || photos.get('gallery-015');
  const ripple = photos.get('gallery-add-115') || photos.get('gallery-058');
  const featuredStock = available.filter(product => product.featured);
  return `<section class="hero" aria-labelledby="hero-title">
    <div class="shell hero-wrap${portrait ? ' with-art' : ''}">
      <div class="hero-copy">
        ${label('ORIGINAL HANDCRAFTED TYE DYE ART')}
        <h1 id="hero-title">${escape(welcome.heading)}</h1>
        <p class="welcome-lead">${escape(welcome.greeting)}</p>
        ${artOrderSteps()}
        <nav class="hero-actions home-shop-links" id="available" aria-label="Shop TYE DYED HIPPIE">
          ${homeShopPhoto('home-stock-title', 'Available Now', shopPath, '/assets/shop/available-now-item-05.webp',
            'Orange, yellow and turquoise double-spiral T-shirt', 568)}
          ${homeShopPhoto('home-bargain-title', 'Bargain Bin', stockPath(bargainStock), '/assets/shop/bargain-bin-item-08.webp',
            'Blue, purple and lime green spiral long-sleeve shirt', 456)}
          ${button('Custom Creations', '/custom/', 'secondary', 'sparkles')}
        </nav>
        ${paragraphs(welcome.paragraphs)}
        <p class="hero-slogan">I don’t have business relationships. I have relationships.</p>
        <p class="hero-slogan">${studio.slogan}</p>
        <p class="welcome-signoff">${escape(welcome.signoff)}<br>${escape(welcome.signature)}</p>
        <div class="hero-actions">${textLink('Regular Stock', stockPath('regular'))}
          ${textLink('Gallery', '/gallery/')}
          ${textLink('See My Signature Designs', '/designs/')}
          ${familySection ? textLink('Family Tie-Dye Packages', '#family-packages') : ''}</div>
        ${audioControl()}
      </div>
      ${portrait ? `<div class="hero-collage${hearts && ripple ? ' with-details' : ''}">
        <figure class="hero-portrait"><a href="/artist/" aria-label="Meet Andrew">${mediaAsset(portrait, { eager: true, priority: true, sizes: '(max-width: 760px) 66vw, min(33vw, 470px)' })}</a>
          <figcaption>Hey, I’m Andrew!</figcaption></figure>
        ${hearts && ripple ? `<div class="hero-details">
          <a href="/designs/hearts/" aria-label="Explore my Hearts design">${mediaAsset(hearts, { eager: true, sizes: '(max-width: 760px) 30vw, min(16vw, 225px)' })}</a>
          <a href="/designs/ripple/" aria-label="Explore my Ripple design">${mediaAsset(ripple, { eager: true, sizes: '(max-width: 760px) 30vw, min(16vw, 225px)' })}</a>
        </div>` : ''}
      </div>` : ''}
    </div>
  </section>
  ${freshFeature()}
  ${surpriseFeature()}
  ${familySection}
  <div class="shell">
    ${artInActionHome(actionPhotos.filter(photo => ['gallery-003', 'gallery-add-122', 'gallery-027', 'gallery-050'].includes(photo.id)))}
    <aside class="valentine-banner" data-valentine-banner hidden>
      <h2>Two Hearts for Valentine’s Day</h2>
      <p>Let’s make two shirts that go together, with the colors you both love.</p>
      ${button('Explore Two Hearts Become One', '/matching-couples/#two-hearts-title', 'heart-button', 'heart')}
    </aside>
    ${heartFeature(photos)}
    ${songFeature()}
  </div>
  <section class="shell home-section" id="order" aria-labelledby="order-title">
    <div class="section-heading">
      <div><h2 id="order-title">Order Your Custom Creation</h2><p>${salesMessage}</p></div>${textLink('See all custom pricing', '/pricing/')}
    </div>
    <div class="flagship-grid">${flagships.map(collection => flagshipCard(collection, photos.get(collection.photoIds[0]), photos.get(collection.companionPhoto))).join('')}</div>
    ${paymentGuidance()}
    <section class="more-creations" aria-labelledby="more-creations-title">
      <div class="section-heading"><div><h2 id="more-creations-title">What else can I make for you?</h2><p>Pick something that feels like you and tell me the colors you’ve been dreaming up.</p></div></div>
      <div class="order-grid">${storefrontOffers.map(offer => offerCard(offer, photos.get(offer.expansionPhoto) || photos.get(offer.photo))).join('')}</div>
    </section>
  </section>
  ${featuredStock.length ? `<section class="shell home-section home-stock" aria-labelledby="featured-stock-title">
    <div class="section-heading"><h2 id="featured-stock-title">Featured finished pieces</h2>${textLink('Shop all available items', shopPath)}</div>
    ${productCards(featuredStock)}</section>` : ''}
  <section class="shell story-grid" aria-label="The studio and its purpose">
    ${storyCard('artist', 'The Hippie’s Comeback', 'I’m back at the dye table, making new art and catching up with people who’ve been wearing my tie-dyes for years.', 'Read my story', '/artist/#the-hippies-comeback', photos.get('gallery-001'))}
    ${storyCard('giving', 'Color With a Purpose', 'I want the color I put into the world to reach a little further, through Christian ministry and community outreach.', 'Here’s why I give', '/giving/', photos.get('gallery-067'))}
  </section>
  <section class="shell home-section gallery-home" aria-labelledby="gallery-title">
    <div class="section-heading"><div><h2 id="gallery-title">From My Hands to Your Home</h2><p>Come see the dye table, the folds and the colors that make it onto my finished pieces.</p></div>${textLink('Visit my gallery', '/gallery/')}</div>
    ${process.length || artwork.length ? mediaGallery([...process, ...artwork].slice(0, 3)) : ''}
  </section>
  ${testimonials()}`;
}

function pageIntro(kicker, heading, intro, symbol, { photo, action, photoAction, tone = '' } = {}) {
  return `<section class="page-intro ${tone ? `intro-${tone}` : ''}"><div class="shell intro-wrap${photo ? ' with-photo' : ''}">
    <div class="intro-copy">${kicker ? label(kicker, symbol) : ''}<h1>${escape(heading)}</h1>${intro ? `<p>${escape(intro)}</p>` : ''}
      ${action ? `<div class="storefront-actions">${action}</div>` : ''}</div>
    ${photo ? `<figure class="intro-photo">${mediaAsset(photo, { eager: true, priority: true, sizes: portraitSizes })}
      ${photoAction ? `<figcaption>${photoAction}</figcaption>` : ''}</figure>` : ''}
  </div></section>`;
}

function catalog(category, archiveAvailable, photos) {
  const items = category ? available.filter(product => product.categories.includes(category.slug)) : available;
  const relatedArchive = category && portfolioCategories.find(item => item.shop === category.slug);
  const galleryLink = relatedArchive ? `${route(`gallery/${relatedArchive.slug}`)}#past-creations` : '/gallery/#past-creations';
  const featuredCollection = flagships.find(collection => collection.id === (category?.slug === 'overalls' ? 'overalls'
    : ['bedding-and-sheet-sets', 'pillowcases'].includes(category?.slug) ? 'bedding' : ''));
  const offer = storefrontOffers.find(item => item.shop === category?.slug);
  const offerPhoto = offer && (photos.get(offer.expansionPhoto) || photos.get(offer.photo));
  const categoryPricing = {
    'bedding-and-sheet-sets': ['bedding', 'complete-set'], pillowcases: ['bedding', 'pillowcases'],
    't-shirts': ['shirt'], 'long-sleeve-shirts': ['long-sleeve'], hoodies: ['hoodie'], overalls: ['overalls'],
    dresses: ['dress'], tapestries: ['textile'], accessories: ['bucket-hat', '', 'socks'],
  }[category?.slug] || [];
  const [priceProduct, priceOption, extraPrice] = categoryPricing;
  const categoryOrder = category ? {
    'custom-artwork': 'other', 'limited-edition-collections': 'other', accessories: 'other',
    tapestries: 'textile', 'hoodies': 'hoodie', dresses: 'dress', 'long-sleeve-shirts': 'long-sleeve',
    'christian-inspired-creations': 'faith',
  }[category.slug] : undefined;
  const stockHeading = category ? `${category.name} · Available Now` : 'Available Now';
  const categoryLinks = `<nav class="filters" aria-label="Product categories">
    <a href="${shopPath}"${category ? '' : ' aria-current="page"'}>All product categories</a>
    ${categories.filter(item => item.slug !== bargainStock).map(item => `<a href="${route(`shop/${item.slug}`)}"${item === category ? ' aria-current="page"' : ''}>${escape(item.name)}</a>`).join('')}
  </nav>`;
  return `${pageIntro('', stockHeading,
    category?.description || 'See what’s ready now or find a design you’d love me to make for you.', 'bag')}
    <section class="shell inner-section" aria-labelledby="browse-heading">
      ${category ? '' : `<div class="order-guidance">
        <h2 class="small-heading">Found a design you love?</h2>
        <p>Open a finished piece to request that exact item. To have something made for you, choose <strong>Order This Design</strong> on a listing that offers it or <strong>Order From This Photo</strong> in the gallery.</p>
        <p>I can make a similar heart, Mr. Charlie, line or spiral design in your size and colors. Every piece is dyed by hand and will have its own variations.</p>
        ${textLink('Find a design in the gallery', '/gallery/#past-creations')}
      </div>`}
      <h2 id="browse-heading" class="small-heading">${category ? 'Browse by category' : 'Browse available items'}</h2>
      ${category ? categoryLinks : `<nav class="filters stock-filters" aria-label="Available stock">
        ${[['', 'All Items'], ...stockTypes].map(([type, title]) => `<a href="${stockPath(type)}" data-stock-filter="${type}"${type ? '' : ' aria-current="page"'}>${title}</a>`).join('')}
      </nav>
      <p class="form-help" data-bargain-description hidden>Shop discounted pieces, experiments, and past custom creations whose colors or designs differed from the request.</p>`}
      <div data-live-listings="" data-category="${escape(category?.slug || '')}">
        ${items.length ? productCards(items) : ''}<p class="archive-notice" data-empty-listings role="status"${items.length ? ' hidden' : ''}>Loading available items…</p>
      </div>
      ${category ? '' : `<details class="shop-categories"><summary>Browse product categories</summary>${categoryLinks}</details>`}
      ${featuredCollection ? flagshipCard(category.slug === 'pillowcases' ? { ...featuredCollection, option: 'pillowcases' } : featuredCollection,
        photos.get(category.slug === 'pillowcases' ? 'gallery-049' : featuredCollection.photoIds[0]))
        : offer ? `<div class="category-offer">${offerCard(offer, offerPhoto)}</div>`
          : button('Order a Custom Creation', orderLink({ product: categoryOrder, design: artistChoice.id }))}
      ${priceProduct ? `<div class="category-pricing"><h3>${escape(defaultPricing.products[priceProduct].name)}</h3>
        ${priceBadge(priceProduct, '', priceOption)}${extraPrice ? `<h3>Custom Socks</h3>${priceBadge(extraPrice)}` : ''}
        ${textLink('See all custom pricing', '/pricing/')}</div>` : ''}
      ${archiveAvailable ? `<p class="related-gallery">${textLink('Explore past creations for inspiration', galleryLink)}</p>` : ''}
    </section>`;
}

function productDetail(product, share) {
  const { name, id, description, size, measurements, material, colors, pattern, care, photos, video, status } = product;
  const details = [['Item number', id], ['Size', size], ['Measurements', measurements],
    ['Material', material], ['Colors', colors], ['Pattern', pattern], ['Care', care]];
  return `<section class="shell inner-section detail-page">
    ${shopBrowseLinks(status === 'sold' ? '<a class="back-link" href="/gallery/#past-creations">Past creations</a>' : '')}
    <div class="product-detail"><div class="product-photos">${photos.map((item, index) =>
      `<figure>${mediaAsset(item, { eager: index === 0 })}${item.caption ? `<figcaption>${escape(item.caption)}</figcaption>` : ''}</figure>`).join('')}
    ${video ? mediaGallery([video]) : ''}</div>
    <div>${label(status === 'sold' ? 'Sold' : 'Original TYE DYE') }<h1>${escape(name)}</h1>
    <p>${escape(description)}</p>${status === 'sold' ? '' : `<p class="price">${productPrice(product)}</p>`}
    <dl>${details.filter(([, value]) => value).map(([key, value]) => `<div><dt>${key}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>
    ${share.custom !== false ? button('Order This Design', shareOrderLink(share)) : ''}
    ${textLink('See available creations', '/shop/')}
    ${shareTools(share)}</div></div>
  </section>`;
}

function artistJourneyArticle(byId) {
  const { title, opening, openingPhotoIds, chapters, thanks } = artistJourney;
  const { signoff, signature, signatureTitle } = studio.artistStory;
  const chapterPhotos = photoIds => {
    const photos = photoIds.flatMap(id => {
      const photo = byId.get(id);
      return photo ? [{ ...photo, caption: photo.caption || portfolioCopy[id]?.title || photo.title }] : [];
    });
    return photos.length ? `<div class="journey-media">${mediaGallery(photos, {
      sizes: photos.length === 1 ? portraitSizes : '(max-width: 760px) calc((100vw - 52px) / 2), min(20vw, 300px)',
    })}</div>` : '';
  };
  return `<article class="shell artist-journey" id="colorful-trip" aria-labelledby="colorful-trip-title">
    <header class="journey-opening journey-layout">
      <div class="prose journey-copy">
        <h2 id="colorful-trip-title">${escape(title)}</h2>
        ${paragraphs(opening)}
      </div>
      ${chapterPhotos(openingPhotoIds)}
    </header>
    <nav class="filters journey-index" aria-label="Story chapters">
      ${chapters.map(chapter => `<a href="#${escape(chapter.id)}">${escape(chapter.title)}</a>`).join('')}
    </nav>
    ${chapters.map(chapter => `<section class="journey-chapter journey-layout" id="${escape(chapter.id)}" aria-labelledby="${escape(chapter.id)}-title">
      <div class="prose journey-copy">
        <h3 id="${escape(chapter.id)}-title">${escape(chapter.title)}</h3>
        ${paragraphs(chapter.paragraphs)}
      </div>
      ${chapterPhotos(chapter.photoIds)}
    </section>`).join('')}
    ${songFeature('h3')}
    <div class="artist-farewell prose">
      <p>${escape(thanks)}</p>
      <blockquote>${studio.artistMessage}</blockquote>
      <p class="artist-signoff">${escape(signoff)}<br><span class="artist-signature">${escape(signature)}</span><br>${escape(signatureTitle)}</p>
      <div class="storefront-actions">${button('Request a Custom TYE DYE Creation', '/custom/')}</div>
    </div>
  </article>`;
}

function artist(photos, process, byId) {
  const { artistStory: story } = studio;
  const portrait = photos.find(photo => photo.id === 'gallery-001');
  const processPhoto = process.find(photo => photo.id === 'gallery-add-008') || process[0];
  const customerPhotos = ['gallery-025', 'gallery-add-122'].flatMap(id => {
    const photo = byId.get(id);
    return photo ? [{ ...photo, caption: photo.caption || photo.title, order: photoSelection(photo) }] : [];
  });
  const otherPhotos = photos.filter(photo => photo !== portrait).map(photo => ({
    ...photo, caption: photo.caption || photo.title, order: photoSelection(photo),
  }));
  const additionalProcess = [...process.filter(photo => photo !== processPhoto), ...studio.artistMedia];
  return `<section class="artist-intro">
    <div class="shell writing-grid artist-story">
      <div class="prose artist-copy">${label('Meet the Hippie', 'spiral')}
        <h1>Hey, I’m Andrew,<br> <em>the TYE DYED HIPPIE!</em></h1>
        ${paragraphs(story.opening)}
        <div class="storefront-actions">${textLink('Read my story', '#colorful-trip')}</div>
      </div>
      ${portrait ? `<figure class="artist-portrait">${mediaAsset({ ...portrait, alt: 'Andrew in colorful overalls beside Princess Patty at a creek.' }, { eager: true, priority: true, sizes: portraitSizes })}
        <figcaption><p>Me and Princess Patty</p>${textLink('Order Custom Overalls', orderLink(photoSelection(portrait)))}</figcaption></figure>` : ''}
    </div>
  </section>
  <section class="shell inner-section writing-grid artist-story" aria-labelledby="artist-purpose">
    <div class="prose">
      <h2 id="artist-purpose">What bringing color means to me</h2>
      ${paragraphs(story.purpose)}
      ${paragraphs(studio.artistBio)}
    </div>
    ${processPhoto ? `<figure class="artist-portrait">${mediaAsset(processPhoto, { sizes: portraitSizes })}
      <figcaption><p>${escape(processPhoto.caption)}</p>${textLink('Visit my creative gallery', '/gallery/#studio-work')}</figcaption></figure>` : ''}
  </section>
  <section class="shell inner-section writing-grid artist-story" aria-labelledby="artist-creations">
    ${customerPhotos.length ? `<div class="artist-customer-photos">${mediaGallery(customerPhotos)}</div>` : ''}
    <div class="prose">
      <h2 id="artist-creations">Color out in the world</h2>
      ${paragraphs(story.creations)}
      <div class="storefront-actions">${button('Request a Custom Creation', '/custom/')}
        ${customerPhotos.length ? textLink('Meet the Happy Hippies', '/gallery/happy-hippies/') : ''}</div>
    </div>
  </section>
  ${artistJourneyArticle(byId)}
  ${otherPhotos.length ? `<section class="shell inner-section" aria-labelledby="artist-photos">
    <div class="section-heading"><div><h2 id="artist-photos">A few moments in color</h2><p>Here I am with some of the pieces I’ve made, in the studio and out in the world.</p></div></div>
    ${mediaGallery(otherPhotos)}</section>` : ''}
  ${additionalProcess.length ? `<section class="shell inner-section" aria-labelledby="artist-process">
    <div class="section-heading"><div><h2 id="artist-process">How the color comes together</h2><p>Come take a peek at my work in progress.</p></div>${textLink('Visit my creative gallery', '/gallery/#studio-work')}</div>
    ${mediaGallery(additionalProcess)}</section>` : ''}`;
}

function giving(photo) {
  return `${pageIntro('', 'Color With a Purpose', 'Making TYE DYE is one way I share a little love. I want what I make here to help support Christian ministry and community outreach, too.', 'heart',
    { photo, tone: 'giving' })}
    <section class="shell inner-section">
      <div class="prose giving-copy"><h2>What giving means to me</h2>
      <p>My faith in Jesus Christ is at the heart of my work. I hope the color I bring into someone’s day can carry that love a little further.</p>
      <p>I’ll share giving updates here when contributions are confirmed.</p>
      ${studio.givingStories.map(item => `<article><h3>${escape(item.title)}</h3>${paragraphs(item.paragraphs)}</article>`).join('')}
      ${textLink('A little about me', '/artist/')}</div>
    </section>`;
}

function galleryFilters(category, availableCategories) {
  return `<nav class="filters" aria-label="Gallery categories">
    <a href="/gallery/#past-creations"${category ? '' : ' aria-current="page"'}>All past creations</a>
    ${availableCategories.map(item => `<a href="${route(`gallery/${item.slug}`)}#past-creations"${item === category ? ' aria-current="page"' : ''}>${escape(item.name)}</a>`).join('')}
  </nav>`;
}

function galleryPage(entries, category, { hasPortfolio, hasCustomers, availableCategories, process }) {
  const shopCategory = category && categories.find(item => item.slug === category.shop);
  const intro = hasPortfolio ? 'Pick a photo of a design you love and ask me to make something similar in your size and colors.'
    : 'Come see how I turn folded, tied and dyed fabric into something you can wear.';
  return `${pageIntro(category ? 'From My Gallery' : '', category?.name || 'My Creative Gallery', category?.description || intro, 'camera')}
    <section class="shell inner-section" id="past-creations" aria-labelledby="past-heading"><h2 id="past-heading">Past Creations</h2>
      ${hasPortfolio ? `<p class="archive-notice">Choose <strong>Order From This Photo</strong> to start a custom request with that photo attached. I’ll use it as a reference, and your piece will have its own variations.</p>
        <div class="archive-actions">${textLink('Plan a custom creation', '/custom/')}
        ${hasCustomers ? textLink('Meet the Happy Hippies', '/gallery/happy-hippies/') : ''}
        ${category?.slug === 'matching-sets' ? textLink('Explore Matching Couples', '/matching-couples/') : ''}
        ${shopCategory ? textLink(`Browse ${shopCategory.name.toLowerCase()} in the shop`, route(`shop/${shopCategory.slug}`)) : ''}</div>
        ${galleryFilters(category, availableCategories)}
        ${category ? '' : `<div data-reference-shelf hidden><h3 class="archive-subheading">Past shop pieces I can make again</h3>
          <div data-live-listings="references"></div></div>`}
        ${entries.length ? portfolioCards(entries) : emptyState('Nothing in this corner yet', 'Have a look through another part of my gallery.', 'spiral')}`
      : sold.length ? productCards(sold) : emptyState('More color is on the way', 'I’ll share my past work here as I add it. In the meantime, tell me what you’d like me to make.', 'spiral', textLink('Explore custom creations', '/custom/'))}
      ${hasPortfolio && !category && sold.length ? `<h3 class="archive-subheading">Past shop listings</h3>${productCards(sold)}` : ''}
    </section>
    ${category ? '' : `<section class="shell inner-section" aria-labelledby="studio-work"><h2 id="studio-work">Behind the Scenes</h2>
      ${process.length || artwork.length ? mediaGallery([...process, ...artwork]) : emptyState('A peek at my process', 'I’ll share folding, tying, dyeing and finished reveals here as I add them.', 'camera')}
    </section>`}`;
}

const artInActionPath = '/my-art-in-action/';
const artInActionMessage = [
  'As much as I love creating TYE DYE, there’s something even groovier about seeing my artwork out in the world!',
  'From the littlest hippies to the oldest hippies, from concerts and festivals to family reunions, mountain adventures and everyday life, these beautiful people are bringing my artwork to life.',
  'One of my greatest joys is seeing people enjoying something I’ve made especially for them.',
  'Come meet some of my Happy Hippies and see my art in action!',
];

function artInActionIntro() {
  return `<div class="action-intro">
    <h2 id="art-in-action-title">My Art in Action</h2>
    <p class="action-tagline">Real People. Real Smiles. Groovy TYE DYE.</p>
    <p class="action-subtitle">Bringing color to life, one Happy Hippie at a time.</p>
    <div class="action-rainbow" aria-hidden="true"></div>
    <p class="action-symbols" aria-hidden="true">☮️ ❤️ 🌈</p>
    <p class="action-signature">Made With Love. Worn With Joy.</p>
  </div>`;
}

function artInActionHome(photos) {
  return `<section class="action-celebration action-home" aria-labelledby="art-in-action-title">
    ${artInActionIntro()}
    ${actionMosaic(photos)}
    <div class="action-home-link">
      ${button('Join My Little Hippie Family! ☮️❤️🌈', artInActionPath + '#send-my-photo', 'action-primary', 'camera')}
      ${textLink('See My Art in Action', artInActionPath)}
    </div>
    <details class="action-note"><summary>A note from Andrew</summary>
      <div class="action-letter prose">${paragraphs(artInActionMessage)}</div>
    </details>
  </section>`;
}

function actionMosaic(photos, gallery = false) {
  return `<div class="action-featured" id="${gallery ? 'action-showcase' : 'action-featured'}"${photos.length ? '' : ' hidden'}>
    ${photos.map((photo, index) => `<a href="${gallery ? escape(photo.src) : `${artInActionPath}#customer-photos`}"
      data-archive-photo="${escape(photo.id)}"${gallery ? ` data-art-photo data-caption="${escape(photo.caption || photo.title)}"
      aria-label="Enlarge photo — ${escape(photo.alt)}"` : ''}>${mediaAsset(photo, {
        eager: gallery && index === 0,
        priority: gallery && index === 0,
        sizes: index === 0 ? '(max-width: 660px) 100vw, min(50vw, 640px)' : gridSizes,
      })}</a>`).join('')}
  </div>`;
}

function actionArchiveGroups(entries) {
  const photoCard = (photo, caption, entry) => `<figure class="action-photo" data-archive-photo="${escape(photo.id)}">
      <a href="${escape(photo.src)}" data-art-photo data-caption="${escape(caption || photo.title)}"
        aria-label="Enlarge photo — ${escape(photo.alt)}">${mediaAsset(photo)}</a>
      ${entry ? `<figcaption><p><a href="${galleryPath(entry)}">${escape(caption)}</a></p>${action(entry)}</figcaption>`
        : caption ? `<figcaption>${escape(caption)}</figcaption>` : ''}
    </figure>`;
  const action = entry => textLink('Order something like this', orderLink(photoSelection(entry.photos[0])), `Order something like this — ${entry.title}`);
  const singles = entries.filter(entry => entry.photos.length === 1);
  return entries.filter(entry => entry.photos.length > 1).map(entry => `<section class="action-group">
    <div class="action-group-heading"><h3><a href="${galleryPath(entry)}">${escape(entry.title)}</a></h3>
      ${action(entry)}</div>
    <div class="action-photo-grid">${entry.photos.map(photo => photoCard(photo, photo.caption)).join('')}</div>
  </section>`).join('') + (singles.length ? `<section class="action-group">
    <h3>More Happy Hippies</h3><div class="action-photo-grid">${singles.map(entry =>
      photoCard(entry.photos[0], entry.title, entry)).join('')}</div>
  </section>` : '');
}

function actionUploadForm(owner = false) {
  return `<form class="custom-form action-form" id="${owner ? 'action-owner-upload' : 'action-submission'}" hidden>
    ${owner ? '' : '<label>Email address <input name="email" type="email" autocomplete="email" required maxlength="254"></label>'}
    <label>${owner ? 'Photographs' : 'Photograph'} <input name="file" type="file" accept="image/*,.heic,.heif" required aria-describedby="action-photo-help"${owner ? ' multiple' : ''}></label>
    <p class="form-help" id="action-photo-help">${owner ? 'Choose up to 30 photos. You can add captions and descriptions to individual photos in Pending Review.'
      : 'Choose a photo showing original TYE DYED HIPPIE artwork. Photos are resized for the gallery.'}</p>
    ${owner ? '' : `<label>Photo caption or short story (optional) <textarea name="caption" rows="3" maxlength="200" aria-describedby="action-caption-help"></textarea></label>
      <p class="form-help" id="action-caption-help">Up to 200 characters.</p>
      <label>Describe the photo for someone who can’t see it <input name="alt" maxlength="200" required></label>`}
    ${owner ? '<label>Collection name (optional) <input name="group" list="action-collections" maxlength="80"></label>'
      : `<label class="action-check"><input name="permission" type="checkbox" value="yes" required><span>I took this photo or have the photographer’s permission to share it. Everyone pictured, or their parent or legal guardian, has agreed to let TYE DYED HIPPIE publish this photo on its website.</span></label>
        <p class="form-help">I’ll use your email to follow up about your photo. Your email stays private.</p>
        <div hidden><label>Leave empty <input name="companyWebsite" tabindex="-1" autocomplete="off"></label></div>
        <div id="action-challenge"></div>`}
    <button class="button" type="submit">${owner ? 'Upload photos for review' : 'Send my photo'}</button>
    <p class="form-status" role="status"></p>
  </form>`;
}

function artInActionGallery(entries, photos, privatePreview) {
  return `<div class="shell inner-section action-page">
    <header class="action-celebration action-page-intro">
      ${label('My Art in Action', 'camera')}
      <h1>Join My Little Hippie Family! <span aria-hidden="true">☮️❤️🌈</span></h1>
      <div class="action-invitation-copy">
        <p class="action-tagline">Have you ever purchased a tie-dye from me? I want YOU right here!</p>
        <p>Whether you bought your first tie-dye yesterday or years ago, you’re part of my little Hippie family!</p>
        <p>Share a picture of yourself, your family or even your four-legged friends wearing my artwork. Tell us your story, share a memory or just spread a little love.</p>
        <p>Who knows? You might even become a world-famous TYE DYED HIPPIE model! 😂</p>
      </div>
      ${button('ADD YOUR PHOTO & SHARE YOUR STORY', '#send-my-photo', 'action-participate-button', 'camera')}
      <p class="action-signature">Peace and love, Andrew</p>
    </header>
    <section id="customer-photos" class="action-gallery" aria-label="Customer photo gallery">
      <div id="action-gallery-groups">
        ${actionMosaic(photos, true)}
        <div id="action-live-groups"></div>
        ${entries.length ? `<div class="action-archive">
          ${privatePreview ? '<p class="action-review-note">Private preview of supplied photographs.</p>' : ''}
          ${actionArchiveGroups(entries)}
        </div>` : ''}
      </div>
      <p id="action-gallery-status" role="status">${entries.length ? '' : 'Loading customer photos…'}</p>
      <button class="button secondary" type="button" id="action-more" hidden>See more photos</button>
      <dialog class="action-viewer" id="action-viewer" aria-label="Enlarged customer photograph">
        <button class="button secondary action-close" type="button" data-viewer="close">Close</button>
        <figure><img id="action-viewer-image" alt=""><figcaption id="action-viewer-caption"></figcaption></figure>
        <div class="action-viewer-controls">
          <button class="button secondary" type="button" data-viewer="previous">Previous</button>
          <span id="action-viewer-position" aria-live="polite"></span>
          <button class="button secondary" type="button" data-viewer="next">Next</button>
        </div>
      </dialog>
    </section>
    <div class="action-letter prose">${paragraphs(artInActionMessage)}</div>
    <div class="action-invitations">
      <section id="send-my-photo" class="action-invite" aria-labelledby="action-send-title" tabindex="-1">
        <h2 id="action-send-title">Already one of my Happy Hippies?</h2>
        <p>Send me a picture of you wearing your TYE DYE! I’d love to feature you in My Art in Action.</p>
        <p id="action-submission-status" role="status">Checking photo submissions…</p>
        ${actionUploadForm()}
        <noscript><p>Enable JavaScript to prepare and send your photo.</p></noscript>
      </section>
      <section class="action-invite" aria-labelledby="action-order-title">
        <h2 id="action-order-title">Want to become one of my Happy Hippies?</h2>
        <p>I would love to make something special for you!</p>
        ${button('Request a Custom Creation', '/custom/', 'action-primary')}
      </section>
    </div>
  </div>`;
}

function archiveDetail(entry, shares) {
  const isCustomer = entry.category === 'customers';
  const back = isCustomer ? '/gallery/happy-hippies/' : `${route(`gallery/${entry.category}`)}#past-creations`;
  return `${pageIntro(isCustomer ? 'Happy Hippies' : 'Past Creations · Custom Inspiration', entry.title,
    entry.description || 'Take a closer look at this piece I made. If it sparks an idea, I’d love to hear it.', 'camera')}
    <section class="shell inner-section archive-detail" aria-labelledby="gallery-photos-heading">
      <div class="section-heading"><div><h2 id="gallery-photos-heading">Take a closer look</h2><p>${archiveNotice}</p></div>
        ${textLink(isCustomer ? 'Back to Happy Hippies' : 'Back to the category', back)}</div>
      <div class="archive-photos">${entry.photos.map((photo, index) => {
        const caption = photo.caption || (entry.photos.length > 1 ? photo.title : '');
        return `<figure>${mediaAsset(photo, { eager: index === 0, sizes: portraitSizes })}
          <figcaption>${caption ? `<p>${escape(caption)}</p>` : ''}
            ${textLink('Order From This Photo', shareOrderLink(shares.get('art:' + photo.id)), `Order From This Photo — ${photo.alt}`)}
            ${textLink('Open this photograph', photoSharePath(photo))}
            ${shareTools(shares.get('art:' + photo.id), true)}</figcaption></figure>`;
      }).join('')}</div>
    </section>`;
}

function customInspiration(entries) {
  if (!entries.length) return '';
  return `<section class="shell inner-section" aria-labelledby="custom-inspiration">
    <div class="section-heading"><div><h2 id="custom-inspiration">Custom Inspiration</h2>
      <p>I’ve made coordinated outfits and split-heart shirts before. If you see something you like, let’s start with the colors you love.</p></div>
      ${textLink('Browse matching sets', '/gallery/matching-sets/#past-creations')}</div>
    ${portfolioCards(entries)}
  </section>`;
}

function designPath(design) {
  return route(`designs/${design.id}`);
}

function signatureIndex(designs) {
  return `${pageIntro('', 'My Signature Designs', 'Let me show you a few of the designs I make. Find one that feels like you, then we can play with the colors together.', 'sparkles')}
    <section class="shell inner-section" aria-labelledby="signature-heading">
      <div class="section-heading"><div><h2 id="signature-heading">Find a design you love</h2><p>${handcrafted}</p></div></div>
      <div class="portfolio-grid signature-grid">${designs.map(design => `<article class="design-card">
        <a href="${designPath(design)}" aria-labelledby="design-${design.id}">
          ${designCover(design) ? mediaAsset(designCover(design)) : ''}
          <div class="portfolio-card-copy"><h3 id="design-${design.id}">${escape(design.name)}</h3>
          <p>${escape(design.description)}</p></div></a>
        <div class="design-card-action">${button('Order a Custom Creation', shareOrderLink({ id: 'design:' + design.id, photo: designCover(design)?.id }), 'secondary', 'arrow', `Order a Custom Creation — ${design.name}`)}</div>
      </article>`).join('')}</div>
    </section>`;
}

function signatureDetail(design, photos, share) {
  const examples = design.id === 'hearts' ? design.photos.filter(photo => !heartPairName(photo)) : design.photos;
  const cover = designCover(design);
  const order = shareOrderLink(share);
  return `${pageIntro('My Signature Designs', design.name, design.description, 'sparkles', {
    photo: cover, action: shirtOrderButtons({ ...share, listing: share.id }) || button('Order This Design', order), tone: design.id,
  })}
    <section class="shell inner-section signature-detail" aria-labelledby="inspiration-heading">
      ${shareTools(share)}
      ${design.id === 'hearts' ? heartFeature(photos, true) : ''}
      ${design.story ? `<section class="signature-story prose" aria-labelledby="design-story-title">
        <h2 id="design-story-title">${escape(design.story.heading)}</h2>
        <p>${escape(design.story.body)}</p>
        ${button(design.story.actionLabel, order)}
      </section>` : ''}
      ${priceTable(signaturePrices(defaultPricing, design.id), `data-signature-pricing="${design.id}" aria-label="Design pricing in USD, plus shipping"`)}
      <div class="section-heading"><div><h2 id="inspiration-heading">${escape(design.story?.photosHeading || 'Find your inspiration')}</h2><p>${handcrafted}</p></div></div>
      ${examples.length ? `<p class="archive-notice">${archiveNotice}</p>
        <div class="portfolio-grid">${examples.map((photo, index) => `<figure class="design-card">
          ${mediaAsset(photo)}
          <figcaption><a class="text-link" href="${escape(shareOrderLink(share, photo.id))}" aria-label="Use photo ${index + 1} as inspiration for ${escape(design.name)}">Use this photo as inspiration ${icon('arrow', 17)}</a>${shareTools({ ...share, path: photoSharePath(photo), image: photo.src, id: 'art:' + photo.id }, true)}</figcaption>
        </figure>`).join('')}</div>`
        : '<p class="archive-notice">I’m putting together more examples. You can already ask me to make this design for you.</p>'}
      <p class="related-gallery">${textLink('Browse all signature designs', '/designs/')}</p>
    </section>`;
}

function matchingCouples(photos, share) {
  return `${pageIntro('', 'Matching Couples', 'Pick colors you both love. I’d be happy to make you two pieces that belong together.', 'heart', { tone: 'hearts' })}
    <div class="shell inner-section">
      ${heartFeature(photos, true, share)}
      <div class="storefront-actions">${button('Request Another Matching Creation', orderLink({ product: 'couples' }), 'secondary')}
        ${textLink('Explore matching sets', '/gallery/matching-sets/#past-creations')}</div>
    </div>`;
}

function custom(inspiration, photos, { direct = false, familySection = '' } = {}) {
  const example = photos.get('gallery-024');
  const guidance = `<p>Choose your options to see an estimated product subtotal. I’ll confirm the details of your order personally.</p>
        ${artOrderSteps('h3')}
        <p>${paymentMessage}</p>
        <details class="order-steps"><summary>How your custom order works</summary>
          <ol><li>I personally confirm the design, colors, sizing, product price and shipping.</li>
            <li>I create your original TYE DYE artwork.</li><li>I rinse, wash and dry it.</li>
            <li>I send you photos of the finished piece.</li><li>You review and approve it.</li>
            <li>You pay the agreed amount, including shipping and applicable taxes.</li>
            <li>I ship your order once I confirm full payment.</li></ol>
        </details>`;
  return `${direct ? '' : pageIntro('', 'Custom Creations', 'What have you been thinking up? Tell me what you’d like me to make, or send me the questions you’re still figuring out.', 'sparkles', {
    action: familySection ? textLink('Go to the custom request form', '#custom-order-heading') : '',
  })}
    ${direct ? '' : surpriseFeature()}
    ${familySection}
    <section class="shell inner-section ${direct ? 'direct-order' : 'writing-grid order-layout'}" aria-labelledby="custom-order-heading">
      <div class="prose">${direct ? '<h1 id="custom-order-heading">Customize Your Creation</h1>'
    : `<h2 id="custom-order-heading">Request a Custom Creation</h2><p>${handcrafted}</p>${guidance}`}
        <p id="custom-availability" role="status">Checking request availability…</p>
        <form class="custom-form" id="custom-order" method="post" enctype="multipart/form-data" hidden>
          <input name="listing" type="hidden"><input name="intent" type="hidden"><input name="surprise" type="hidden">
          <p class="form-help" id="surprise-order-help" hidden>Choose your short-sleeve shirt size. I’ll pick the design and colors.</p>
          <div class="order-design-start" data-surprise-hide>
            <div id="order-artwork" hidden>
              <figure class="selected-inspiration" id="selected-inspiration"><img alt="" width="480" height="360"><figcaption></figcaption></figure>
              <p id="listing-inspiration-note" class="form-help" hidden>I’ll work from this photo. Every piece I dye by hand will have its own variations.</p>
            </div>
            <div class="form-row" data-custom-only>
              <label>Product type <select name="product" required><option value="">Choose a product</option></select></label>
              <label id="shirt-sleeves-field" hidden>Sleeve length <select id="shirt-sleeves" disabled></select></label>
              <label id="collection-field" hidden>Product option <select name="collection" disabled></select></label>
              <label id="other-product-field" hidden>Garment or product type <input name="otherProduct" maxlength="120" disabled></label>
              <label>Signature design <select name="design" required></select></label>
              <label>Preferred colors <input name="colors" maxlength="240" placeholder="Leave blank if you’d like a surprise"></label>
              <label>Color placement (optional) <input name="placement" maxlength="400" placeholder="For example, purple in the center and turquoise on the edges"></label>
              <label id="inspiration-picker">Inspiration photograph <select name="inspiration"><option value="">No photo selected</option></select></label>
            </div>
          </div>
          ${overallsSizing('custom-overalls-sizing', true)}
          <div class="form-row">
            <label id="priced-size-field" hidden>Preferred size <select name="listedSize" disabled></select></label>
            <label id="regular-size-field" hidden><span id="regular-size-label">Preferred size</span> <input name="customSize" maxlength="90" disabled></label>
            <label id="first-shirt-size" hidden>First shirt size <select name="firstShirtSize" disabled></select></label>
            <label id="second-shirt-size" hidden>Second shirt size <select name="secondShirtSize" disabled></select></label>
            <label class="overall-measure" hidden>Waist in inches (optional) <input name="waist" type="number" min="1" max="120" step="0.25" inputmode="decimal" disabled></label>
            <label class="overall-measure" hidden>Inseam in inches (optional) <input name="inseam" type="number" min="1" max="120" step="0.25" inputmode="decimal" disabled></label>
            <label id="extra-pairs-field" hidden>Additional pillowcase pairs <input name="extraPairs" type="number" min="0" max="999" value="0" disabled></label>
            <label data-surprise-hide><span id="quantity-label">Quantity</span> <input name="quantity" type="number" min="1" max="999" value="1" required></label>
          </div>
          <fieldset class="size-options" id="overall-matching-sizes" hidden><legend>How many pairs of each size?</legend></fieldset>
          ${direct ? `<div data-custom-only>${artOrderSteps()}</div>` : ''}
          <div class="order-estimate" id="order-estimate" aria-live="polite"></div>
          <div class="form-row">
            <label>Customer name <input name="name" required maxlength="100" autocomplete="name"></label>
            <label>Email address <input name="email" type="email" required maxlength="254" autocomplete="email"></label>
            <label>Phone number <input name="phone" type="tel" required maxlength="35" autocomplete="tel"></label>
            <label>Preferred contact method <select name="contact" required>
              <option>Email</option><option>Text</option><option>Phone call</option>
            </select></label>
            <label data-custom-only>Desired completion date <input name="desiredDate" type="date"></label>
            <label>Fulfillment preference <select name="fulfillment" required>
              <option>Shipping</option><option>Local pickup</option>
            </select></label>
            <label id="destination-field">Shipping ZIP code or destination <input name="destination" maxlength="120" autocomplete="postal-code" required></label>
            <label data-custom-only>Preferred payment method <select name="payment" required>
              <option value="">Choose a method</option><option>Zelle</option><option>Venmo</option><option>Cash App</option>
            </select></label>
          </div>
          <p class="form-help" id="family-order-help" hidden>List each person’s garment, size, design and colors on a separate line. For example, adult medium long-sleeve shirt with a red heart, or youth large hoodie with a blue and green spiral. Tell me what you’re still deciding on.</p>
          <label><span id="order-notes-label">Special requests</span> <textarea name="special" rows="4" maxlength="2000" placeholder="Any details or questions for me?"></textarea></label>
          <label data-custom-only data-surprise-hide>Reference photographs (optional) <input name="references" type="file" accept="image/jpeg,image/png,image/webp" multiple aria-describedby="photo-help"></label>
          <p class="form-help" id="photo-help" data-custom-only data-surprise-hide>You can include up to three JPEG, PNG or WebP photos, each 1.5 MB or smaller.</p>
          <div hidden><label>Leave empty <input name="companyWebsite" tabindex="-1" autocomplete="off"></label></div>
          <div id="order-challenge"></div>
          <p class="form-help" id="order-contact-help">I use your contact details and reference photos to review your request and get back to you.</p>
          <button class="button" type="submit" disabled>Send custom request ${icon('arrow', 18)}</button>
          <p class="form-status" role="alert"></p>
        </form>
        <div class="request-confirmation" id="request-confirmation" role="status" tabindex="-1" hidden></div>
        <noscript><p>Enable JavaScript to send a custom request securely.</p></noscript>
      </div>
      ${direct ? '' : `<aside class="order-sidebar">
        ${example ? `<figure class="collection-photo">${mediaAsset(example, { sizes: portraitSizes })}
          <figcaption>${textLink('Order Custom Overalls', orderLink(photoSelection(example)))}</figcaption></figure>` : ''}
        <p>${textLink('Browse Signature Designs', '/designs/')}</p>
      </aside>`}
    </section>
    ${direct ? '' : customInspiration(inspiration)}`;
}

function ownerPage() {
  return `${pageIntro('Owner Dashboard', 'Order Requests', 'Review in-stock and custom requests, quotes, payments and fulfillment.', 'bag')}
    <section class="shell inner-section owner-layout">
      <div class="storefront-actions">${textLink('List or share artwork', '/owner/listings/')}
        ${textLink('Manage My Art in Action photos', '/owner/gallery/')}
        ${textLink('Edit product pricing', '/owner/pricing/')}</div>
      <p id="owner-status" role="status">Loading orders…</p>
      <section aria-labelledby="request-list-heading"><h2 id="request-list-heading">Requests</h2><div id="owner-orders"></div></section>
      <section id="owner-detail" aria-label="Selected request" hidden></section>
    </section>`;
}

function ownerPricingPage() {
  return `${pageIntro('Owner Dashboard', 'Product Pricing', 'Edit what customers can order and what they’ll see on the storefront.', 'sparkles')}
    <section class="shell inner-section">
      ${textLink('Back to custom orders', '/owner/')}
      <p id="pricing-status" role="status">Loading pricing…</p>
      <form class="custom-form price-editor" id="pricing-editor" hidden>
        <div class="form-row">
          <label>Product <select id="pricing-product"></select></label>
          <label>Product option <select id="pricing-option"></select></label>
          <label>Design name to edit <select id="pricing-design"></select></label>
          <label>Display name <input id="pricing-design-name" maxlength="100"></label>
        </div>
        <div class="storefront-actions">
          <button class="button secondary" type="button" data-add-price="product">Add product</button>
          <button class="button secondary" type="button" data-add-price="option">Add product option</button>
          <button class="button secondary" type="button" data-add-price="design">Add design</button>
        </div>
        <div class="owner-block" id="pricing-rule"></div>
        <button class="button" id="pricing-save" type="submit">Save storefront pricing</button>
      </form>
    </section>`;
}

function ownerArchive(entries) {
  if (!entries.length) return '';
  return `<section class="owner-block" aria-labelledby="action-archive-title">
    <h2 id="action-archive-title">Existing customer photographs</h2>
    <p>Select photos from your supplied library and add them to Pending Review. Matching photos will keep their collection name.</p>
    <form id="action-owner-archive">
      <div class="action-owner-grid">${entries.flatMap(entry => entry.photos.map(photo => {
        const caption = photo.caption || (entry.photos.length > 1 ? photo.title : entry.title);
        const group = entry.photos.length > 1 ? entry.title : '';
        return `<article class="action-archive-tile" data-archive-card>
          <label>${mediaAsset(photo)}<span>${escape(caption)}</span>
            <span class="action-archive-select"><input type="checkbox" name="archive" value="${escape(photo.id)}"
              data-src="${escape(photo.src)}" data-caption="${escape(caption)}" data-alt="${escape(photo.alt)}"
              data-group="${escape(group)}" aria-label="Select ${escape(photo.alt)}"><span data-archive-state>Select photo</span></span>
          </label>
          <a class="text-link" href="#action-review-title" data-archive-manage hidden>Manage photo</a>
        </article>`;
      })).join('')}</div>
      <div class="storefront-actions">
        <button class="button secondary" type="button" data-select-archive>Select all available photos</button>
        <button class="button" type="submit">Add selected to review</button>
        ${textLink('Go to photo review', '#action-review-title')}
      </div>
      <p class="form-status" role="status"></p>
    </form>
  </section>`;
}

function ownerGalleryPage(entries) {
  return `${pageIntro('Owner Dashboard', 'My Art in Action', 'Upload, review and organize customer photos.', 'camera')}
    <div class="shell inner-section action-owner">
      <nav class="storefront-actions" aria-label="Gallery management">
        ${textLink('Back to custom orders', '/owner/')}
        ${button('Upload photos', '#action-upload-title', 'secondary')}
        ${textLink('Review photos', '#action-review-title')}
      </nav>
      ${ownerArchive(entries)}
      <section class="owner-block" aria-labelledby="action-upload-title">
        <h2 id="action-upload-title">Upload customer photos</h2>
        <p>New uploads go to Pending Review. Confirm publication permission when you review and publish the photo.</p>
        ${actionUploadForm(true)}
      </section>
      <section class="owner-block" aria-labelledby="action-review-title">
        <h2 id="action-review-title">Review and manage photographs</h2>
        <p>Give related photos the same collection name to keep couples, families and matching creations together.</p>
        <label>Show <select id="action-owner-state"><option value="pending">Pending Review</option>
          <option value="published">Published</option><option value="hidden">Hidden</option></select></label>
        <datalist id="action-collections"></datalist>
        <p id="action-owner-status" role="status">Loading customer photos…</p>
        <div id="action-owner-list" class="action-owner-grid"></div>
        <button class="button secondary" id="action-owner-more" type="button" hidden>Load more photographs</button>
      </section>
    </div>`;
}

function shareListingPage(item, photo) {
  return `${pageIntro(item.availability, item.name, item.description, 'sparkles', {
    photo, action: shirtOrderButtons({ ...item, listing: item.id }) || button('Order This Design', shareOrderLink(item)),
  })}<section class="shell inner-section">
    ${shopBrowseLinks()}
    ${item.product ? priceBadge(item.product, item.design, item.collection) : ''}
    <p>${handcrafted} The finished piece will have natural variations from the photograph.</p>
    ${shareTools(item)}
    <p>${textLink('See available creations', '/shop/')}</p>
  </section>`;
}

function ownerListingsPage() {
  return `${pageIntro('Owner Dashboard', 'Listings & Sharing', 'Photograph a piece, choose how to offer it, and share its permanent link.', 'camera')}
    <section class="shell inner-section owner-layout">
      ${textLink('Back to custom orders', '/owner/')}
      <p id="listing-status" role="status">Loading listings…</p>
      <div id="owner-listing-list"></div><div id="owner-listing-editor"></div>
      <section class="owner-block"><h2>Share existing designs</h2><div id="owner-share-catalog"></div></section>
      <section class="owner-block"><h2>Interest & sales</h2><div id="owner-referrals"></div></section>
    </section>`;
}

function productSchema(product) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    sku: product.id,
    image: product.photos.map(item => new URL(item.src, studio.origin).href),
    url: new URL(productPath(product), studio.origin).href,
    brand: { '@type': 'Brand', name: studio.name },
  };
  if (product.material) data.material = product.material;
  if (product.colors) data.color = product.colors;
  if (product.size) data.size = product.size;
  // Transactional offers can be added when live sales are enabled.
  return data;
}

export function pages(importedPhotos = [], { privatePreview = false, publicGallery = false, sharing } = {}) {
  const photos = storefrontPhotos(importedPhotos);
  const byId = new Map(photos.map(photo => [photo.id, photo]));
  const familySection = familyPackages(byId);
  const designs = designsWithPhotos(photos);
  const shares = new Map((sharing || shareCatalog(photos, designs, products)).map(item => [item.id, item]));
  const artistPhotos = photos.filter(photo => photo.category === 'artist');
  const process = photos.filter(photo => photo.category === 'process').map(photo => ({ ...photo, caption: photo.title }));
  const customers = groupPhotos(photos.filter(photo => photo.category === 'customers'));
  const portfolio = groupPhotos(photos.filter(photo => !['artist', 'customers', 'process'].includes(photo.category)),
    { expandedBedding: byId.has('gallery-add-038') });
  const availableCategories = portfolioCategories.filter(category => portfolio.some(entry => entry.category === category.slug));
  const babyEntries = portfolio.filter(entry => entry.category === 'baby');
  const actionEntries = privatePreview || publicGallery ? [...customers, ...babyEntries] : [];
  const actionPhotos = privatePreview || publicGallery ? ['gallery-003', 'gallery-add-122', 'gallery-027', 'gallery-add-031', 'gallery-025', 'gallery-050'].flatMap(id =>
    byId.has(id) ? [byId.get(id)] : []) : [];
  const actionPage = {
    active: 'my-art-in-action', title: 'My Art in Action', module: 'art-in-action.js?v=3',
    description: 'Join my little Hippie family. Share a photo and a story about your handmade TYE DYE, and meet the Happy Hippies who wear my artwork.',
    body: artInActionGallery(actionEntries, actionPhotos, privatePreview),
  };
  const archiveOptions = { hasPortfolio: portfolio.length > 0, hasCustomers: customers.length > 0, availableCategories, process };
  const galleryDescription = archiveOptions.hasPortfolio
    ? 'Explore Andrew’s historical TYE DYE artwork, see past creations by category, and find inspiration for a custom piece.'
    : 'Explore Andrew’s creative process, TYE DYE demonstrations, and past one-of-a-kind work.';
  return [
    { path: '/', title: studio.name, description: `I’m Andrew. Let’s make custom TYE DYED bedding, overalls or wearable art in your colors. ${studio.slogan}`, image: (byId.get('gallery-add-046') || byId.get('gallery-001'))?.src, body: home(byId, process, actionPhotos, familySection), module: 'art-in-action.js?v=3' },
    ...flagships.map(collection => {
      const photos = collection.photoIds.flatMap(id => byId.has(id) ? [byId.get(id)] : []);
      const lead = byId.get(collection.detailPhoto) || photos[0];
      const entries = (collection.id === 'bedding' ? portfolio.filter(entry => entry.category === 'bedding')
        : [...portfolio, ...customers].filter(entry => entry.photos.some(photo => photoSelection(photo).product === 'overalls')))
        .filter(entry => entry.photos.some(photo => photo.id.startsWith('gallery-add-')));
      return { path: route(collection.id), active: collection.id, title: collection.title, description: collection.seo,
        image: lead?.src, imageAlt: lead?.alt, sharing: 'collection:' + collection.id, body: flagshipPage(collection, photos, entries, lead, shares.get('collection:' + collection.id)) };
    }),
    { path: '/matching-couples/', title: 'Matching Couples', description: 'Order Two Hearts Become One, a pair of handcrafted TYE DYED shirts in your favorite colors and individual sizes.',
      image: byId.get('gallery-add-122')?.src || byId.get('gallery-036')?.src, imageAlt: shares.get('collection:matching-couples').alt, sharing: 'collection:matching-couples',
      body: matchingCouples(byId, shares.get('collection:matching-couples')) },
    { path: '/shop/', active: 'shop', title: 'Available Now', description: 'Browse completed TYE DYED artwork or order one-of-a-kind bedding, overalls and apparel made for you.', body: catalog(undefined, archiveOptions.hasPortfolio, byId) },
    ...categories.filter(category => category.slug !== bargainStock).map(category => ({ path: route(`shop/${category.slug}`), active: 'shop', title: category.name,
      description: category.description || `Browse ${category.name.toLowerCase()} from Andrew’s independent handmade TYE DYE studio.`, body: catalog(category, archiveOptions.hasPortfolio, byId) })),
    ...[...available, ...sold].map(product => ({ path: productPath(product), active: product.status === 'sold' ? 'gallery' : 'shop', title: product.seoTitle || product.name,
      description: product.seoDescription || product.description, image: product.photos[0].src, body: productDetail(product, shares.get('stock:' + product.slug)), imageAlt: product.photos[0].alt, sharing: 'stock:' + product.slug, structuredData: productSchema(product) })),
    { path: '/artist/', active: 'artist', title: 'Meet the Hippie', description: 'I’m Andrew, the TYE DYE artist behind TYE DYED HIPPIE. Here’s a little about my faith, my work and why I love making things in your colors.', body: artist(artistPhotos, process, byId) },
    { path: '/gallery/', active: 'gallery', title: 'My Creative Gallery', description: galleryDescription, body: galleryPage(portfolio, undefined, archiveOptions) },
    ...availableCategories.map(category => ({
      path: route(`gallery/${category.slug}`), active: 'gallery', title: `${category.name} · Past Creations`,
      description: category.description,
      body: galleryPage(portfolio.filter(entry => entry.category === category.slug), category, archiveOptions),
    })),
    { ...actionPage, path: artInActionPath },
    { ...actionPage, path: '/gallery/happy-hippies/', canonicalPath: artInActionPath },
    ...[...portfolio, ...customers].map(entry => ({ path: galleryPath(entry), active: 'gallery', title: entry.title,
      description: entry.description || archiveNotice, image: entry.photos[0]?.src, imageAlt: entry.photos[0]?.alt, sharing: 'art:' + entry.photos[0]?.id,
      body: archiveDetail(entry, shares),
    })),
    ...(byId.has('gallery-add-038') ? portfolio.filter(entry => entry.id === 'bedding-cool-rainbow').map(entry => ({
      path: '/gallery/piece/gallery-070/', active: 'gallery', title: entry.title, description: archiveNotice,
      image: entry.photos[0].src, body: archiveDetail(entry, shares),
    })) : []),
    { path: '/giving/', active: 'giving', title: 'Color With a Purpose', description: 'I want to support Christian ministry and community outreach through the handmade TYE DYE artwork I make for you.', body: giving(byId.get('gallery-067')) },
    { path: '/designs/', active: 'designs', title: 'Signature Designs', description: 'Come see my signature TYE DYE designs and choose a previous creation as inspiration.', body: signatureIndex(designs) },
    ...designs.map(design => ({ path: designPath(design), active: 'designs', title: design.name, description: design.description, image: designCover(design)?.src, imageAlt: designCover(design)?.alt, sharing: 'design:' + design.id, body: signatureDetail(design, byId, shares.get('design:' + design.id)) })),
    ...[...shares.values()].filter(item => item.id.startsWith('art:') || item.id.startsWith('offer:')).map(item => ({
      path: item.path, active: item.id.startsWith('art:') ? 'gallery' : 'shop', title: item.name,
      description: [item.description, item.availability].filter(Boolean).join(' · '), image: item.image, imageAlt: item.alt,
      sharing: item.id, body: shareListingPage(item, byId.get(item.photo)),
    })),
    { path: '/pricing/', title: 'Custom Pricing', description: 'See my custom TYE DYE prices by product, design and size.', body: pricingPage(byId) },
    { path: '/custom/', title: 'Custom Creations', description: 'Request custom TYE DYE for yourself or your whole family, with your choice of garments, colors and designs.', module: 'custom-order.js?v=8', body: custom(portfolio.filter(entry => entry.category === 'matching-sets'), byId, { familySection }) },
    { path: customOrderPath, title: 'Customize Your Creation', description: 'Choose your garment, size and colors for your original TYE DYE creation.', module: 'custom-order.js?v=8',
      canonicalPath: '/custom/', noIndex: true, body: custom([], byId, { direct: true }) },
    { path: '/owner/', title: 'Order Requests', description: 'Manage in-stock and custom creation requests.', script: 'owner-orders.js?v=2', body: ownerPage() },
    { path: '/owner/listings/', title: 'Listings & Sharing', description: 'List and share TYE DYE artwork.', module: 'owner-listings.js?v=4', body: ownerListingsPage() },
    { path: '/owner/pricing/', title: 'Manage Product Pricing', description: 'Edit the current storefront prices.', module: 'owner-pricing.js', body: ownerPricingPage() },
    { path: '/owner/gallery/', title: 'Manage My Art in Action', description: 'Review customer photo submissions and approve publication.', module: 'owner-art-in-action.js', body: ownerGalleryPage(privatePreview ? actionEntries : []) },
    { path: '/404.html', title: 'Page Not Found', description: 'Return to the TYE DYED HIPPIE storefront.', body: `${pageIntro('Page Not Found', 'Out of the Swirl', 'Looks like this page wandered off. Come on back to my shop.', 'spiral')}<div class="shell inner-section">${button('Return to the studio', '/')}</div>` },
  ];
}

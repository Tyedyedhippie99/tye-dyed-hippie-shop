import { studio, categories, products, gallery } from './content/store.mjs';
import { designsWithPhotos, paymentMessage, storefrontPhotos } from './content/designs.mjs';
import { artistChoice, beddingSizes, customProducts, flagships, handcrafted, heartPairName, matchingHearts, orderLink, overallsSizes, paymentPolicy, paymentTiming, photoSelection, salesMessage, sizingConfirmation, storefrontOffers } from './content/storefront.mjs';
import { groupPhotos, portfolioCategories } from './portfolio.mjs';

const escape = (value = '') => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

const icons = {
  spiral: '<path d="M12 11.5c2.8-2.3 5.2 2.6 1.5 4.3-4.8 2.2-8-3.5-4.8-7 3.7-4 10.4-1.1 10.9 4.3.6 6.6-6.4 10.3-12 7C1.9 16.8 2.7 8 7.5 4.6c3.3-2.4 8-2.4 11.5 0"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  down: '<path d="M12 4v15m-6-6 6 6 6-6"/>',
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

const nav = [
  ['Bedding', 'bedding'], ['Overalls', 'overalls'], ['Signature Designs', 'designs'], ['Available Now', 'shop'], ['Gallery', 'gallery'], ['Meet the Artist', 'artist'], ['Giving', 'giving'],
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
      <button class="menu-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="site-nav" hidden>${icon('menu', 24)}</button>
      <nav class="navigation" id="site-nav" aria-label="Main navigation">${navLinks(active)}
        <a class="mobile-custom" href="/custom/">Custom Creations</a>
      </nav>
      ${button('Custom Creations', '/custom/', 'header-action', 'sparkles')}
    </div>
  </header>`;
}

function footer() {
  return `<footer class="site-footer">
    <div class="shell">
      <div class="footer-main"><div>${wordmark()}<p>${studio.slogan}</p></div>
      <nav aria-label="Footer navigation">${navLinks('')}<a href="/custom/">Custom Creations</a></nav>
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

export function layout({ title, description, path, active, body, image, structuredData, script }) {
  const fullTitle = title === studio.name ? `${title} | Handmade TYE DYE & Wearable Art` : `${title} | ${studio.name}`;
  const canonical = new URL(path, studio.origin).href;
  const socialImage = image ? new URL(image, studio.origin).href : '';
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#0e0915">
  <meta name="robots" content="noindex, nofollow">
  <title>${escape(fullTitle)}</title>
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${escape(canonical)}">
  <meta property="og:site_name" content="${studio.name}">
  <meta property="og:title" content="${escape(fullTitle)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${escape(canonical)}">
  <meta property="og:type" content="${structuredData ? 'product' : 'website'}">
  ${socialImage ? `<meta property="og:image" content="${escape(socialImage)}">` : ''}
  <meta name="twitter:card" content="${socialImage ? 'summary_large_image' : 'summary'}">
  <meta name="twitter:title" content="${escape(fullTitle)}">
  <meta name="twitter:description" content="${escape(description)}">
  ${socialImage ? `<meta name="twitter:image" content="${escape(socialImage)}">` : ''}
  <link rel="stylesheet" href="/assets/styles.css">
  <script src="/assets/site.js" defer></script>
  ${script ? `<script src="/assets/${script}" defer></script>` : ''}
  ${structuredData ? `<script type="application/ld+json">${JSON.stringify(structuredData).replaceAll('<', '\\u003c')}</script>` : ''}
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>
  ${header(active)}
  <main id="main" tabindex="-1">${body}</main>
  ${footer()}
</body>
</html>`;
}

function emptyState(title, copy, symbol, action = '') {
  return `<div class="empty-state"><span class="empty-mark">${icon(symbol, 28)}</span>
    <div><h3>${title}</h3><p>${copy}</p>${action}</div></div>`;
}

const gridSizes = '(max-width: 350px) calc(100vw - 36px), (max-width: 680px) calc((100vw - 52px) / 2), min(29vw, 396px)';
const portraitSizes = '(max-width: 680px) calc(100vw - 36px), min(43vw, 580px)';

function mediaAsset(item, { eager = false, sizes = gridSizes } = {}) {
  if (item.type === 'video') {
    return `<video controls playsinline preload="none" aria-label="${escape(item.alt)}"${item.poster ? ` poster="${escape(item.poster)}"` : ''}>
      <source src="${escape(item.src)}"${item.format ? ` type="${escape(item.format)}"` : ''}>
      ${item.captions ? `<track kind="captions" src="${escape(item.captions)}" srclang="en" label="English">` : ''}
      <a href="${escape(item.src)}">Open video</a></video>`;
  }
  const sources = item.variants?.length ? [
    ...item.variants, { src: item.src, width: item.width },
  ].map(variant => `${escape(variant.src)} ${variant.width}w`).join(', ') : '';
  return `<img src="${escape(item.src)}"${sources ? ` srcset="${sources}" sizes="${sizes}"` : ''} alt="${escape(item.alt)}" width="${item.width}" height="${item.height}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`;
}

function mediaGallery(items) {
  return `<div class="media-grid">${items.map(item => `<figure>${mediaAsset(item)}${item.caption || item.order
    ? `<figcaption>${item.caption ? `<p>${escape(item.caption)}</p>` : ''}${item.order ? textLink(item.order.button, orderLink(item.order)) : ''}</figcaption>` : ''}</figure>`).join('')}</div>`;
}

const productPath = product => route(`shop/piece/${product.slug}`);
const productPrice = product => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: product.currency,
}).format(product.priceMinor / 100);

function productCards(items) {
  return `<div class="product-grid">${items.map(product => `<article class="product-card">
    <a href="${productPath(product)}">${mediaAsset(product.photos[0])}<div class="product-card-copy">
    <h3>${escape(product.name)}</h3><p>${product.status === 'sold' ? 'Sold' : productPrice(product)}</p></div></a>
  </article>`).join('')}</div>`;
}

const available = products.filter(product => product.status === 'available' && product.quantity > 0);
const sold = products.filter(product => product.status === 'sold' && product.showInGallery);
const artwork = gallery.filter(item => item.published);
const paragraphs = values => values.map(value => `<p>${escape(value)}</p>`).join('');
const galleryPath = entry => route(`gallery/piece/${entry.id}`);
const archiveNotice = 'Historical artwork for custom inspiration. These pieces are unavailable for purchase.';

function portfolioCards(entries) {
  return `<div class="portfolio-grid">${entries.map(entry => {
    const cover = entry.cover || entry.photos[0];
    const headingId = `card-${cover.id}`;
    return `<article class="portfolio-card"><a href="${galleryPath(entry)}" aria-labelledby="${headingId}">
      ${mediaAsset(cover)}
      <div class="portfolio-card-copy"><h3 id="${headingId}">${escape(entry.title)}</h3>
        ${entry.photos.length > 1 ? `<p>${entry.photos.length} photos</p>` : ''}</div>
    </a><div class="portfolio-order">${textLink(artworkOrderText(cover), orderLink(photoSelection(cover)))}</div></article>`;
  }).join('')}</div>`;
}

function artworkOrderText(photo) {
  const selection = photoSelection(photo);
  if (selection.product === 'shirt') {
    const designs = { 'mr-charlie': 'Order Your Own Mr. Charlie', hearts: 'Create Your Custom Heart Shirt', spiral: 'Choose Your Spiral Colors' };
    return designs[selection.design] || selection.button;
  }
  return selection.button;
}

function storyCard(kind, category, heading, copy, action, url, symbol) {
  return `<article class="story-card story-${kind}">
    <div class="story-content">${label(category, symbol)}<h3>${heading}</h3><p>${copy}</p>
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

function flagshipSelection(collection, photo) {
  const inspiration = photoSelection(photo);
  return photoSelection(photo, { product: collection.id,
    collection: collection.option || (inspiration.product === collection.id && inspiration.collection) || collection.collection });
}

function flagshipCard(collection, photo) {
  const path = route(collection.id);
  return `<article class="flagship-card">
    <div class="flagship-heading">
      ${madeToOrder()}
      <h3><a href="${path}">${escape(collection.title)}</a></h3>
    </div>
    ${photo ? `<a class="flagship-photo" href="${path}" aria-label="Explore ${escape(collection.title)}">${mediaAsset(photo, { eager: true, sizes: portraitSizes })}</a>` : ''}
    <div class="flagship-copy">
      <p class="flagship-subtitle">${escape(collection.subtitle)}</p>
      <p>${escape(collection.description)}</p>
      <div class="storefront-actions">${button(collection.button, orderLink(flagshipSelection(collection, photo)))}
        ${textLink('Explore the collection', path)}</div>
    </div>
  </article>`;
}

function offerCard(offer, photo) {
  const selection = photoSelection(photo, offer);
  return `<article class="order-card">
    ${photo ? `<div class="order-card-photo">${mediaAsset(photo)}</div>` : ''}
    <div class="order-card-copy">${madeToOrder()}<h3>${escape(offer.title)}</h3>
      <p>${escape(offer.copy)}</p>
      ${button('Order Now', orderLink(selection), 'card-order', 'arrow', `Order Now — ${offer.title}`)}
      ${offer.collectionPage ? textLink('Explore Matching Couples', offer.collectionPage) : ''}</div>
  </article>`;
}

function flagshipPage(collection, photos, additionalEntries) {
  const first = photos[0];
  return `${pageIntro('Individually Made to Order', collection.title, collection.subtitle, 'sparkles')}
    <section class="shell inner-section flagship-detail" aria-labelledby="collection-order">
      <div class="writing-grid">
        <div class="prose"><h2 id="collection-order">${collection.id === 'bedding' ? 'Build Your Bedding Set' : 'Make Your Overalls Your Own'}</h2>
          <p>${escape(collection.description)}</p><p>${escape(collection.details)}</p>
          <p>${handcrafted}</p>
          ${collection.id === 'overalls' ? overallsSizing('overalls-page-sizing') : ''}
          ${paymentGuidance()}
          <div class="storefront-actions">${button(collection.button, orderLink(flagshipSelection(collection, first)))}</div>
        </div>
        ${first ? `<figure class="collection-photo">${mediaAsset(first, { eager: true, sizes: portraitSizes })}
          <figcaption>${textLink('Order using this photo', orderLink(flagshipSelection(collection, first)), `Order using this photo — ${first.alt}`)}</figcaption></figure>` : ''}
      </div>
      ${photos.length > 1 ? `<section class="collection-examples" aria-labelledby="collection-examples">
        <h2 id="collection-examples">Find Your Inspiration</h2><p class="archive-notice">${archiveNotice}</p>
        <div class="portfolio-grid">${photos.slice(1).map(photo => `<figure class="design-card">${mediaAsset(photo)}
          <figcaption>${textLink('Order using this photo', orderLink(flagshipSelection(collection, photo)), `Order using this photo — ${photo.alt}`)}</figcaption></figure>`).join('')}</div>
      </section>` : ''}
      ${additionalEntries.length ? `<section class="collection-examples" aria-labelledby="expanded-examples">
        <h2 id="expanded-examples">${collection.id === 'bedding' ? 'Complete Sets and Sheet Views' : 'More Ways to Wear Overalls'}</h2>
        <p class="archive-notice">${archiveNotice}</p>${portfolioCards(additionalEntries)}
      </section>` : ''}
    </section>`;
}

const heartOrder = photo => orderLink(photoSelection(photo, { product: matchingHearts.id }));

function heartFeature(photos, showAll = false) {
  const examples = matchingHearts.examples.map(example => ({
    ...example, photos: example.photos.flatMap(([id, caption]) => photos.has(id) ? [{ ...photos.get(id), caption }] : []),
  })).filter(example => example.photos.length);
  const worn = examples.find(example => example.photos[0].category === 'customers');
  const flat = examples.find(example => example.photos[0].id === 'gallery-add-100') ||
    examples.find(example => example !== worn);
  const lead = worn?.photos[0] || flat?.photos[0];
  const highlights = [...(flat?.photos || []), ...(worn?.photos.slice(0, 1) || [])];
  const render = photos => `<div class="heart-examples">${photos.map(photo => `<figure>
    ${mediaAsset(photo, { sizes: showAll ? portraitSizes : '(max-width: 680px) calc(100vw - 72px), min(29vw, 396px)' })}<figcaption><p>${escape(photo.caption)}</p>
    ${textLink('Use this photo as inspiration', heartOrder(photo), `Use this photo as inspiration — ${photo.alt}`)}</figcaption>
  </figure>`).join('')}</div>`;
  return `<section class="heart-feature" aria-labelledby="two-hearts-title">
    <div class="heart-feature-copy">${madeToOrder()}<h2 id="two-hearts-title">${matchingHearts.name}</h2>
      ${paragraphs(matchingHearts.copy)}
      <div class="storefront-actions">${button(matchingHearts.button, heartOrder(lead))}
        ${showAll ? '' : textLink('Explore the matching shirts', '/matching-couples/#two-hearts-title')}</div>
    </div>
    ${examples.length ? showAll ? examples.map(example => `<div class="heart-example-group">
      <h3>${escape(example.name)}</h3>${render(example.photos)}</div>`).join('') : render(highlights) : ''}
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
  return `<div class="order-guidance"><p><strong>${paymentPolicy}</strong></p><p>${paymentTiming}</p></div>`;
}

function home(photos, process) {
  const heroArt = photos.get('gallery-053');
  const featuredStock = available.filter(product => product.featured);
  return `<section class="hero" aria-labelledby="hero-title">
    <div class="hero-image" aria-hidden="true"></div>
    <div class="shell hero-wrap${heroArt ? ' with-art' : ''}">
      <div class="hero-copy">
        ${label('ORIGINAL HANDCRAFTED TYE DYE ART')}
        <h1 id="hero-title"><span>TYE DYED</span> <span>HIPPIE</span></h1>
        <p class="hero-slogan">Bringing Color to a<br class="hero-break"> Sometimes Dark and Cruel World.</p>
        <p class="hero-sales">${salesMessage}</p>
        <div class="hero-actions">${button('Order a Custom Creation', orderLink({ design: artistChoice.id }))}${button('Signature Designs', '/designs/', 'secondary', 'sparkles')}</div>
        <div class="hero-collections">${textLink('Custom Bedding', '/bedding/')}${textLink('Custom Overalls', '/overalls/')}</div>
        ${audioControl()}
      </div>
      ${heroArt ? `<figure class="hero-art"><a href="${escape(orderLink(photoSelection(heroArt)))}" aria-label="Order a textile inspired by this artwork">${mediaAsset(heroArt, { eager: true, sizes: portraitSizes })}</a></figure>` : ''}
      <a class="explore" href="#order" aria-label="Explore custom creations">${icon('down', 19)}</a>
    </div>
  </section>
  <section class="shell home-section" id="order" aria-labelledby="order-title">
    <div class="section-heading">
      <div><h2 id="order-title">Order Your Custom Creation</h2><p>Choose a piece, bring your colors, and let Andrew make it for you.</p></div>
    </div>
    ${paymentGuidance()}
    <div class="flagship-grid">${flagships.map(collection => flagshipCard(collection, photos.get(collection.photoIds[0]))).join('')}</div>
    ${heartFeature(photos)}
    <div class="order-grid" aria-label="More made-to-order creations">${storefrontOffers.map(offer => offerCard(offer, photos.get(offer.expansionPhoto) || photos.get(offer.photo))).join('')}</div>
  </section>
  <section class="shell home-section home-stock" id="available" aria-labelledby="available-title">
    <div class="section-heading"><div><h2 id="available-title">Available Now</h2>
      <p>${available.length ? 'Explore completed pieces as they become available.' : 'Andrew is taking custom requests. Check here for finished pieces when they become available.'}</p></div>
      ${available.length ? textLink('Browse completed pieces', '/shop/') : textLink('Start a custom request', '/custom/')}</div>
    ${featuredStock.length ? productCards(featuredStock) : ''}
  </section>
  <section class="shell story-grid" aria-label="The studio and its purpose">
    ${storyCard('artist', 'Behind the Dye', 'Meet the Artist', 'Get to know Andrew, the hands and heart behind TYE DYED HIPPIE.', 'Meet Andrew', '/artist/', 'spiral')}
    ${storyCard('giving', 'Made to Give', 'Color With a Purpose', 'Handmade art with a heart for Christian ministry and community outreach.', 'Explore the purpose', '/giving/', 'heart')}
  </section>
  <section class="shell home-section gallery-home" aria-labelledby="gallery-title">
    ${label('Custom Inspiration', 'camera')}
    <div class="section-heading"><div><h2 id="gallery-title">The Creative Gallery</h2><p>See what Andrew has made and choose a past creation as inspiration.</p></div>${textLink('Visit the gallery', '/gallery/')}</div>
    ${process.length || artwork.length ? mediaGallery([...process, ...artwork].slice(0, 3)) : ''}
  </section>
  ${testimonials()}`;
}

function pageIntro(kicker, heading, intro, symbol) {
  return `<section class="page-intro"><div class="shell">${label(kicker, symbol)}<h1>${escape(heading)}</h1><p>${escape(intro)}</p></div></section>`;
}

function catalog(category, archiveAvailable, photos) {
  const items = category ? available.filter(product => product.categories.includes(category.slug)) : available;
  const relatedArchive = category && portfolioCategories.find(item => item.shop === category.slug);
  const galleryLink = relatedArchive ? `${route(`gallery/${relatedArchive.slug}`)}#past-creations` : '/gallery/#past-creations';
  const featuredCollection = flagships.find(collection => collection.id === (category?.slug === 'overalls' ? 'overalls'
    : ['bedding-and-sheet-sets', 'pillowcases'].includes(category?.slug) ? 'bedding' : ''));
  const offer = storefrontOffers.find(item => item.shop === category?.slug);
  const offerPhoto = offer && (photos.get(offer.expansionPhoto) || photos.get(offer.photo));
  const categoryOrder = category ? {
    'custom-artwork': 'other', 'limited-edition-collections': 'other', accessories: 'other',
    tapestries: 'textile', 'hoodies': 'hoodie', dresses: 'dress', 'long-sleeve-shirts': 'long-sleeve',
    'christian-inspired-creations': 'faith',
  }[category.slug] : undefined;
  const stockHeading = category ? `${category.name} · Available Now` : 'Available Now';
  return `${pageIntro('Completed Artwork', stockHeading,
    category?.description || 'Browse finished pieces when they become available, or start a made-to-order creation today.', 'bag')}
    <section class="shell inner-section" aria-labelledby="browse-heading">
      <h2 id="browse-heading" class="small-heading">Browse by category</h2>
      <nav class="filters" aria-label="Product categories">
        <a href="/shop/"${category ? '' : ' aria-current="page"'}>All creations</a>
        ${categories.map(item => `<a href="${route(`shop/${item.slug}`)}"${item === category ? ' aria-current="page"' : ''}>${escape(item.name)}</a>`).join('')}
      </nav>
      ${items.length ? productCards(items) : '<p class="archive-notice">There are no finished pieces listed here right now. You can request a custom creation in your colors.</p>'}
      ${featuredCollection ? flagshipCard(category.slug === 'pillowcases' ? { ...featuredCollection, option: 'pillowcases' } : featuredCollection,
        photos.get(category.slug === 'pillowcases' ? 'gallery-049' : featuredCollection.photoIds[0]))
        : offer ? `<div class="category-offer">${offerCard(offer, offerPhoto)}</div>`
          : button('Order a Custom Creation', orderLink({ product: categoryOrder, design: artistChoice.id }))}
      ${archiveAvailable ? `<p class="related-gallery">${textLink('Explore past creations for inspiration', galleryLink)}</p>` : ''}
    </section>`;
}

function productDetail(product) {
  const { name, id, description, size, measurements, material, colors, pattern, care, photos, video, status } = product;
  const details = [['Item number', id], ['Size', size], ['Measurements', measurements],
    ['Material', material], ['Colors', colors], ['Pattern', pattern], ['Care', care]];
  return `<section class="shell inner-section detail-page">
    <a class="back-link" href="${status === 'sold' ? '/gallery/#past-creations' : '/shop/'}">${status === 'sold' ? '‹ Back to the gallery' : '‹ Back to the shop'}</a>
    <div class="product-detail"><div class="product-photos">${photos.map((item, index) =>
      `<figure>${mediaAsset(item, { eager: index === 0 })}${item.caption ? `<figcaption>${escape(item.caption)}</figcaption>` : ''}</figure>`).join('')}
    ${video ? mediaGallery([video]) : ''}</div>
    <div>${label(status === 'sold' ? 'Sold' : 'Original TYE DYE') }<h1>${escape(name)}</h1>
    <p>${escape(description)}</p>${status === 'sold' ? '' : `<p class="price">${productPrice(product)}</p>`}
    <dl>${details.filter(([, value]) => value).map(([key, value]) => `<div><dt>${key}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>
    ${status === 'sold' ? button('Plan a similar creation', '/custom/') : '<p>Online ordering is not open yet.</p>'}</div></div>
  </section>`;
}

function artist(photos) {
  const portrait = photos.find(photo => photo.id === 'gallery-001');
  const otherPhotos = photos.filter(photo => photo !== portrait).map(photo => ({
    ...photo, caption: photo.caption || photo.title, order: photoSelection(photo),
  }));
  if (portrait) otherPhotos.push(...studio.artistMedia);
  return `${pageIntro('The Hands Behind the Dye', 'Meet Andrew', studio.slogan, 'spiral')}
    <section class="shell inner-section writing-grid">
      <div class="prose"><h2>Meet the Artist</h2><p>Andrew is the artist behind TYE DYED HIPPIE. His original, handmade TYE DYE brings together creativity, individuality, and his faith in Jesus Christ.</p>
      ${paragraphs(studio.artistBio)}<blockquote>“${studio.artistMessage}”<cite>Andrew</cite></blockquote>${textLink('Explore the creative gallery', '/gallery/')}</div>
      ${portrait ? `<figure class="artist-portrait">${mediaAsset({ ...portrait, alt: 'Andrew in colorful overalls beside Princess Patty at a creek.' }, { sizes: portraitSizes })}<figcaption><p>Andrew and Princess Patty</p>${textLink('Order Custom Overalls', orderLink(photoSelection(portrait)))}</figcaption></figure>`
        : studio.artistMedia.length ? mediaGallery(studio.artistMedia) : '<div class="decorative abstract-artist" aria-hidden="true"></div>'}
    </section>
    ${otherPhotos.length ? `<section class="shell inner-section" aria-labelledby="artist-photos"><h2 id="artist-photos">Around the Studio</h2>
      ${mediaGallery(otherPhotos)}</section>` : ''}`;
}

function giving() {
  return `${pageIntro('The Heart of the Studio', 'Color With a Purpose', 'Handmade TYE DYE with a heart for giving.', 'heart')}
    <section class="shell inner-section writing-grid">
      <div class="prose"><h2>Making room for generosity</h2>
      <p>Through the sale of handmade TYE DYE artwork, Andrew intends for TYE DYED HIPPIE to support Christian ministry and community outreach.</p>
      <p>Giving updates will be shared here as contributions are confirmed.</p>
      ${studio.givingStories.map(item => `<article><h3>${escape(item.title)}</h3>${paragraphs(item.paragraphs)}</article>`).join('')}
      ${textLink('Meet Andrew', '/artist/')}</div>
      <div class="decorative abstract-giving" aria-hidden="true"></div>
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
  const intro = hasPortfolio ? 'Explore Andrew’s original TYE DYE artwork and find ideas for a custom creation.'
    : 'See how folded, tied, and dyed fabric becomes one-of-a-kind wearable art.';
  return `${pageIntro('Creative Gallery', category?.name || 'The Artist’s Gallery', category?.description || intro, 'camera')}
    <section class="shell inner-section" id="past-creations" aria-labelledby="past-heading"><h2 id="past-heading">Past Creations</h2>
      ${hasPortfolio ? `<p class="archive-notice">${archiveNotice}</p>
        <div class="archive-actions">${textLink('Plan a custom creation', '/custom/')}
        ${hasCustomers ? textLink('Meet the Happy Hippies', '/gallery/happy-hippies/') : ''}
        ${category?.slug === 'matching-sets' ? textLink('Explore Matching Couples', '/matching-couples/') : ''}
        ${shopCategory ? textLink(`Browse ${shopCategory.name.toLowerCase()} in the shop`, route(`shop/${shopCategory.slug}`)) : ''}</div>
        ${galleryFilters(category, availableCategories)}
        ${entries.length ? portfolioCards(entries) : emptyState('No past creations in this category yet', 'Choose another category to explore the gallery.', 'spiral')}`
      : sold.length ? productCards(sold) : emptyState('The artwork archive is coming', 'Past pieces selected for the gallery will appear here.', 'spiral', textLink('Explore custom creations', '/custom/'))}
      ${hasPortfolio && !category && sold.length ? `<h3 class="archive-subheading">Past shop listings</h3>${productCards(sold)}` : ''}
    </section>
    ${category ? '' : `<section class="shell inner-section" aria-labelledby="studio-work"><h2 id="studio-work">Behind the Scenes</h2>
      ${process.length || artwork.length ? mediaGallery([...process, ...artwork]) : emptyState('Studio footage will appear here', 'Look for folding, tying, dyeing, and artwork reveals as Andrew adds them.', 'camera')}
    </section>`}`;
}

function happyHippies(entries, babyEntries) {
  return `${pageIntro('The Artist’s Gallery', 'Happy Hippies', 'From matching family overalls to a run down the slopes, see how people wear Andrew’s handcrafted TYE DYE.', 'heart')}
    <section class="shell inner-section" aria-labelledby="customer-gallery-heading">
      <div class="section-heading"><div><h2 id="customer-gallery-heading">TYE DYE in the Wild</h2><p>${archiveNotice}</p></div>
      ${textLink('Explore past creations', '/gallery/#past-creations')}</div>
      ${portfolioCards(entries)}
      ${babyEntries.length ? `<h3 class="archive-subheading">Baby One-Pieces</h3>${portfolioCards(babyEntries)}` : ''}
    </section>`;
}

function archiveDetail(entry) {
  const isCustomer = entry.category === 'customers';
  const back = isCustomer ? '/gallery/happy-hippies/' : `${route(`gallery/${entry.category}`)}#past-creations`;
  const intro = entry.description ? `${entry.description} ${archiveNotice}` : archiveNotice;
  return `${pageIntro(isCustomer ? 'Happy Hippies' : 'Past Creations · Custom Inspiration', entry.title,
    intro, 'camera')}
    <section class="shell inner-section archive-detail" aria-labelledby="gallery-photos-heading">
      <div class="section-heading"><h2 id="gallery-photos-heading">${entry.photos.length > 1 ? 'Gallery Photos' : 'Gallery Photo'}</h2>
        ${textLink(isCustomer ? 'Back to Happy Hippies' : 'Back to the category', back)}</div>
      <div class="archive-photos">${entry.photos.map((photo, index) => {
        const caption = photo.caption || (entry.photos.length > 1 ? photo.title : '');
        return `<figure>${mediaAsset(photo, { eager: index === 0, sizes: portraitSizes })}
          <figcaption>${caption ? `<p>${escape(caption)}</p>` : ''}
            ${textLink(artworkOrderText(photo), orderLink(photoSelection(photo)), `${artworkOrderText(photo)} — ${photo.alt}`)}</figcaption></figure>`;
      }).join('')}</div>
    </section>`;
}

function customInspiration(entries) {
  if (!entries.length) return '';
  return `<section class="shell inner-section" aria-labelledby="custom-inspiration">
    <div class="section-heading"><div><h2 id="custom-inspiration">Custom Inspiration</h2>
      <p>Explore coordinated outfits and split-heart shirt pairs. These past creations are unavailable for purchase.</p></div>
      ${textLink('Browse matching sets', '/gallery/matching-sets/#past-creations')}</div>
    ${portfolioCards(entries)}
  </section>`;
}

function designPath(design) {
  return route(`designs/${design.id}`);
}

function signatureIndex(designs) {
  return `${pageIntro('Original TYE DYE Art', 'Signature Designs', handcrafted, 'sparkles')}
    <section class="shell inner-section" aria-labelledby="signature-heading">
      <div class="section-heading"><div><h2 id="signature-heading">Explore the Designs</h2>
        <p>These previous creations are available to browse for inspiration.</p></div></div>
      <div class="portfolio-grid">${designs.map(design => `<article class="design-card">
        <a href="${designPath(design)}" aria-labelledby="design-${design.id}">
          ${design.photos.length ? mediaAsset(design.photos[0]) : '<div class="design-art" aria-hidden="true"></div>'}
          <div class="portfolio-card-copy"><h3 id="design-${design.id}">${escape(design.name)}</h3>
          <p>${escape(design.description)}</p></div></a>
        <div class="design-card-action">${button('Order a Custom Creation', orderLink(photoSelection(design.photos[0], { design: design.id })), 'secondary')}</div>
      </article>`).join('')}</div>
    </section>`;
}

function signatureDetail(design, photos) {
  const examples = design.id === 'hearts' ? design.photos.filter(photo => !heartPairName(photo)) : design.photos;
  return `${pageIntro('Signature Designs', design.name, design.description, 'sparkles')}
    <section class="shell inner-section signature-detail" aria-labelledby="inspiration-heading">
      ${design.id === 'hearts' ? heartFeature(photos, true) : ''}
      <div class="section-heading"><div><h2 id="inspiration-heading">Choose Your Inspiration</h2><p>${handcrafted}</p></div>
        ${button('Order a Custom Creation', orderLink(photoSelection(design.photos[0], { design: design.id })))}</div>
      ${examples.length ? `<p class="archive-notice">These photographs show previous creations. The original pieces are unavailable for purchase.</p>
        <div class="portfolio-grid">${examples.map((photo, index) => `<figure class="design-card">
          ${mediaAsset(photo)}
          <figcaption><a class="text-link" href="${escape(orderLink(photoSelection(photo, { design: design.id })))}" aria-label="Use photo ${index + 1} as inspiration for ${escape(design.name)}">Use this photo as inspiration ${icon('arrow', 17)}</a></figcaption>
        </figure>`).join('')}</div>`
        : '<p class="archive-notice">Andrew is preparing example photographs for this design. You can still request a custom creation.</p>'}
      <p class="related-gallery">${textLink('Browse all signature designs', '/designs/')}</p>
    </section>`;
}

function matchingCouples(photos) {
  return `${pageIntro('Made to Order', 'Matching Couples', 'Choose shared colors and make a pair of original creations together.', 'heart')}
    <div class="shell inner-section">
      ${heartFeature(photos, true)}
      <div class="storefront-actions">${button('Request Another Matching Creation', orderLink({ product: 'couples' }), 'secondary')}
        ${textLink('Explore matching sets', '/gallery/matching-sets/#past-creations')}</div>
    </div>`;
}

function custom(inspiration, designs, photos) {
  const example = photos.get('gallery-024');
  return `${pageIntro('Made for You', 'Custom Creations', 'Tell Andrew what you’d like him to make.', 'sparkles')}
    <section class="shell inner-section writing-grid order-layout">
      <div class="prose"><h2>Request a Custom Creation</h2><p>${handcrafted}</p>
        <p>Andrew prices each request individually based on the artwork, garment, size and quantity.</p>
        ${paymentGuidance()}
        <p>${paymentMessage}</p>
        <p id="custom-availability" role="status">Checking request availability…</p>
        <form class="custom-form" id="custom-order" method="post" enctype="multipart/form-data" hidden>
          <div class="form-row">
            <label>Product type <select name="product" required><option value="">Choose a product</option>
              ${customProducts.map(product => `<option value="${product.id}">${escape(product.name)}</option>`).join('')}</select></label>
            <label id="collection-field" hidden><span id="collection-label">Collection</span><select name="collection" disabled></select></label>
            <label id="other-product-field" hidden>Garment or product type <input name="otherProduct" maxlength="120" disabled></label>
            <label>Signature design <select name="design" required>
              <option value="${artistChoice.id}">${artistChoice.name}</option>
              ${designs.map(design => `<option value="${design.id}">${escape(design.name)}</option>`).join('')}</select></label>
            <label>Inspiration photograph <select name="inspiration"><option value="">No photo selected</option></select></label>
            <label>Preferred colors <input name="colors" maxlength="240" placeholder="Leave blank for Andrew to choose"></label>
          </div>
          ${overallsSizing('custom-overalls-sizing', true)}
          <div class="form-row">
            <label id="regular-size-field">Preferred size <input name="size" required maxlength="90" placeholder="Include sizes for matching pieces"></label>
            <label id="first-shirt-size" hidden>First shirt size <input name="firstShirtSize" maxlength="45" disabled></label>
            <label id="second-shirt-size" hidden>Second shirt size <input name="secondShirtSize" maxlength="45" disabled></label>
            <label id="overalls-size-field" hidden>Preferred overalls size <select name="overallsSize" disabled>
              <option value="">Choose a size</option>${overallsSizes.map(size => `<option value="${size.name}">${size.name}${size.limited ? ' · limited availability' : ''}</option>`).join('')}</select></label>
            <label id="bedding-size-field" hidden>Bedding size <select name="beddingSize" disabled>
              <option value="">Choose a standard size</option>${beddingSizes.map(size => `<option>${size}</option>`).join('')}</select></label>
            <label class="overall-measure" hidden>Waist in inches (optional) <input name="waist" type="number" min="1" max="120" step="0.25" inputmode="decimal" disabled></label>
            <label class="overall-measure" hidden>Inseam in inches (optional) <input name="inseam" type="number" min="1" max="120" step="0.25" inputmode="decimal" disabled></label>
            <label>Quantity <input name="quantity" type="number" min="1" max="999" value="1" required></label>
          </div>
          <figure class="selected-inspiration" id="selected-inspiration" hidden><img alt="" width="360" height="270"><figcaption></figcaption></figure>
          <details class="additional-sizes" id="overall-matching-sizes" hidden><summary>Add sizes for matching overalls</summary>
            <p class="form-help">Select any additional sizes. Use special requests to tell Andrew how many of each size you need.</p>
            <div class="size-options">${overallsSizes.map(size => `<label><input type="checkbox" name="additionalOverallSizes" value="${size.name}" disabled> ${size.name}${size.limited ? ' · limited' : ''}</label>`).join('')}</div>
          </details>
          <div class="form-row">
            <label>Customer name <input name="name" required maxlength="100" autocomplete="name"></label>
            <label>Email address <input name="email" type="email" required maxlength="254" autocomplete="email"></label>
            <label>Phone number <input name="phone" type="tel" required maxlength="35" autocomplete="tel"></label>
            <label>Preferred contact method <select name="contact" required>
              <option>Email</option><option>Text</option><option>Phone call</option>
            </select></label>
            <label>Desired completion date <input name="desiredDate" type="date"></label>
            <label>Fulfillment preference <select name="fulfillment" required>
              <option>Shipping</option><option>Local pickup</option>
            </select></label>
            <label>Preferred payment method <select name="payment" required>
              <option value="">Choose a method</option><option>Zelle</option><option>Venmo</option><option>Cash App</option>
            </select></label>
          </div>
          <label>Special requests <textarea name="special" rows="4" maxlength="2000"></textarea></label>
          <label>Reference photographs (optional) <input name="references" type="file" accept="image/jpeg,image/png,image/webp" multiple aria-describedby="photo-help"></label>
          <p class="form-help" id="photo-help">You can include up to three JPEG, PNG or WebP photos, each 1.5 MB or smaller.</p>
          <div hidden><label>Leave empty <input name="companyWebsite" tabindex="-1" autocomplete="off"></label></div>
          <div id="order-challenge"></div>
          <p class="form-help">Your contact details and reference photos are used to review and follow up on your request.</p>
          <button class="button" type="submit">Send custom request ${icon('arrow', 18)}</button>
          <p class="form-status" role="alert"></p>
        </form>
        <div class="request-confirmation" id="request-confirmation" role="status" tabindex="-1" hidden></div>
        <noscript><p>Enable JavaScript to send a custom request securely.</p></noscript>
      </div>
      <aside class="order-sidebar">
        ${example ? `<figure class="collection-photo">${mediaAsset(example, { sizes: portraitSizes })}
          <figcaption>${textLink('Order Custom Overalls', orderLink(photoSelection(example)))}</figcaption></figure>` : ''}
        <p>${textLink('Browse Signature Designs', '/designs/')}</p>
      </aside>
    </section>
    ${customInspiration(inspiration)}`;
}

function ownerPage() {
  return `${pageIntro('Owner Dashboard', 'Custom Orders', 'Review requests, quotes, payments and fulfillment.', 'bag')}
    <section class="shell inner-section owner-layout">
      <p id="owner-status" role="status">Loading orders…</p>
      <section aria-labelledby="request-list-heading"><h2 id="request-list-heading">Requests</h2><div id="owner-orders"></div></section>
      <section id="owner-detail" aria-label="Selected request" hidden></section>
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

export function pages(importedPhotos = []) {
  const photos = storefrontPhotos(importedPhotos);
  const byId = new Map(photos.map(photo => [photo.id, photo]));
  const designs = designsWithPhotos(photos);
  const artistPhotos = photos.filter(photo => photo.category === 'artist');
  const process = photos.filter(photo => photo.category === 'process').map(photo => ({ ...photo, caption: photo.title }));
  const customers = groupPhotos(photos.filter(photo => photo.category === 'customers'));
  const portfolio = groupPhotos(photos.filter(photo => !['artist', 'customers', 'process'].includes(photo.category)),
    { expandedBedding: byId.has('gallery-add-038') });
  const availableCategories = portfolioCategories.filter(category => portfolio.some(entry => entry.category === category.slug));
  const babyEntries = portfolio.filter(entry => entry.category === 'baby');
  const archiveOptions = { hasPortfolio: portfolio.length > 0, hasCustomers: customers.length > 0, availableCategories, process };
  const galleryDescription = archiveOptions.hasPortfolio
    ? 'Explore Andrew’s historical TYE DYE artwork, see past creations by category, and find inspiration for a custom piece.'
    : 'Explore Andrew’s creative process, TYE DYE demonstrations, and past one-of-a-kind work.';
  return [
    { path: '/', title: studio.name, description: `Order custom TYE DYED bedding, overalls, made-to-order clothing and personalized wearable artwork from Andrew. ${studio.slogan}`, image: byId.get('gallery-053')?.src, body: home(byId, process) },
    ...flagships.map(collection => {
      const photos = collection.photoIds.flatMap(id => byId.has(id) ? [byId.get(id)] : []);
      const entries = (collection.id === 'bedding' ? portfolio.filter(entry => entry.category === 'bedding')
        : [...portfolio, ...customers].filter(entry => entry.photos.some(photo => photoSelection(photo).product === 'overalls')))
        .filter(entry => entry.photos.some(photo => photo.id.startsWith('gallery-add-')));
      return { path: route(collection.id), active: collection.id, title: collection.title, description: collection.seo,
        image: photos[0]?.src, body: flagshipPage(collection, photos, entries) };
    }),
    { path: '/matching-couples/', title: 'Matching Couples', description: 'Order Two Hearts Become One, a pair of handcrafted TYE DYED shirts in your favorite colors and individual sizes.',
      image: byId.get('gallery-add-122')?.src || byId.get('gallery-036')?.src, body: matchingCouples(byId) },
    { path: '/shop/', active: 'shop', title: 'Available Now', description: 'Browse completed TYE DYED artwork or order one-of-a-kind bedding, overalls and apparel made for you.', body: catalog(undefined, archiveOptions.hasPortfolio, byId) },
    ...categories.map(category => ({ path: route(`shop/${category.slug}`), active: 'shop', title: category.name,
      description: category.description || `Browse ${category.name.toLowerCase()} from Andrew’s independent handmade TYE DYE studio.`, body: catalog(category, archiveOptions.hasPortfolio, byId) })),
    ...[...available, ...sold].map(product => ({ path: productPath(product), active: product.status === 'sold' ? 'gallery' : 'shop', title: product.seoTitle || product.name,
      description: product.seoDescription || product.description, image: product.photos[0].src, body: productDetail(product), structuredData: productSchema(product) })),
    { path: '/artist/', active: 'artist', title: 'Meet Andrew', description: 'Meet Andrew, the independent TYE DYE artist behind TYE DYED HIPPIE, and learn about his art and faith.', body: artist(artistPhotos) },
    { path: '/gallery/', active: 'gallery', title: 'The Artist’s Gallery', description: galleryDescription, body: galleryPage(portfolio, undefined, archiveOptions) },
    ...availableCategories.map(category => ({
      path: route(`gallery/${category.slug}`), active: 'gallery', title: `${category.name} · Past Creations`,
      description: category.description,
      body: galleryPage(portfolio.filter(entry => entry.category === category.slug), category, archiveOptions),
    })),
    ...(customers.length ? [{ path: '/gallery/happy-hippies/', active: 'gallery', title: 'Happy Hippies',
      description: 'See Andrew’s handcrafted TYE DYE worn by couples, families, groups, and a snowboarder in the Happy Hippies photo gallery.', body: happyHippies(customers, babyEntries) }] : []),
    ...[...portfolio, ...customers].map(entry => ({ path: galleryPath(entry), active: 'gallery', title: entry.title,
      description: entry.description || archiveNotice, image: entry.photos[0]?.src,
      body: archiveDetail(entry),
    })),
    ...(byId.has('gallery-add-038') ? portfolio.filter(entry => entry.id === 'bedding-cool-rainbow').map(entry => ({
      path: '/gallery/piece/gallery-070/', active: 'gallery', title: entry.title, description: archiveNotice,
      image: entry.photos[0].src, body: archiveDetail(entry),
    })) : []),
    { path: '/giving/', active: 'giving', title: 'Color With a Purpose', description: 'Learn about Andrew’s intention to support Christian ministry and community outreach through handmade TYE DYE artwork.', body: giving() },
    { path: '/designs/', active: 'designs', title: 'Signature Designs', description: 'Explore Andrew’s signature TYE DYE designs and choose a previous creation as inspiration.', body: signatureIndex(designs) },
    ...designs.map(design => ({ path: designPath(design), active: 'designs', title: design.name, description: design.description, image: design.photos[0]?.src, body: signatureDetail(design, byId) })),
    { path: '/custom/', title: 'Custom Creations', description: 'Request a one-of-a-kind TYE DYED piece with your preferred colors, patterns and garment.', script: 'custom-order.js', body: custom(portfolio.filter(entry => entry.category === 'matching-sets'), designs, byId) },
    { path: '/owner/', title: 'Custom Orders', description: 'Manage custom creation requests.', script: 'owner-orders.js', body: ownerPage() },
    { path: '/404.html', title: 'Page Not Found', description: 'Return to the TYE DYED HIPPIE storefront.', body: `${pageIntro('Page Not Found', 'Out of the Swirl', 'This page isn’t available.', 'spiral')}<div class="shell inner-section">${button('Return to the studio', '/')}</div>` },
  ];
}

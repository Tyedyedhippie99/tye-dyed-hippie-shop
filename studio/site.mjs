import { studio, categories, products, gallery } from './content/store.mjs';
import { portfolioPhotoCopy } from './content/portfolio-copy.mjs';
import { designsWithPhotos, paymentMessage } from './content/designs.mjs';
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
const button = (text, url, variant = '', symbol = 'arrow') =>
  `<a class="button ${variant}" href="${escape(url)}">${escape(text)}${icon(symbol, 18)}</a>`;
const textLink = (text, url) => `<a class="text-link" href="${escape(url)}">${escape(text)}${icon('arrow', 17)}</a>`;

const nav = [
  ['Shop', 'shop'], ['Signature Designs', 'designs'], ['Meet the Artist', 'artist'], ['Gallery', 'gallery'], ['Giving', 'giving'],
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
  const socialImage = new URL(image || '/assets/cosmic-ink.webp', studio.origin).href;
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
  <meta property="og:image" content="${escape(socialImage)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escape(fullTitle)}">
  <meta name="twitter:description" content="${escape(description)}">
  <meta name="twitter:image" content="${escape(socialImage)}">
  <link rel="icon" href="/assets/studio-icon.png" type="image/png">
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
  return `<div class="media-grid">${items.map(item => `<figure>${mediaAsset(item)}${item.caption ? `<figcaption>${escape(item.caption)}</figcaption>` : ''}</figure>`).join('')}</div>`;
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
const featured = available.filter(product => product.featured);
const artwork = gallery.filter(item => item.published);
const paragraphs = values => values.map(value => `<p>${escape(value)}</p>`).join('');
const galleryPath = entry => route(`gallery/piece/${entry.id}`);
const archiveNotice = 'Historical artwork for custom inspiration. These pieces are unavailable for purchase.';
const featuredPhotoIds = ['gallery-024', 'gallery-037', 'gallery-047', 'gallery-057', 'gallery-067', 'gallery-066'];

function portfolioCards(entries) {
  return `<div class="portfolio-grid">${entries.map(entry => {
    const cover = entry.cover || entry.photos[0];
    const headingId = `card-${cover.id}`;
    return `<article class="portfolio-card"><a href="${galleryPath(entry)}" aria-labelledby="${headingId}">
      ${mediaAsset(cover)}
      <div class="portfolio-card-copy"><h3 id="${headingId}">${escape(entry.title)}</h3>
        ${entry.photos.length > 1 ? `<p>${entry.photos.length} photos</p>` : ''}</div>
    </a></article>`;
  }).join('')}</div>`;
}

function featuredArchive(entries) {
  return featuredPhotoIds.flatMap(id => {
    const entry = entries.find(item => item.photos.some(photo => photo.id === id));
    return entry ? [{ ...entry, cover: entry.photos.find(photo => photo.id === id) }] : [];
  });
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

function home(past) {
  return `<section class="hero" aria-labelledby="hero-title">
    <div class="hero-image" aria-hidden="true"></div>
    <div class="shell hero-wrap">
      <div class="hero-copy">
        ${label('ORIGINAL HANDCRAFTED TYE DYE ART')}
        <h1 id="hero-title"><span>TYE DYED</span> <span>HIPPIE</span></h1>
        <p class="hero-slogan">Bringing Color to a<br class="hero-break"> Sometimes Dark and Cruel World.</p>
        <div class="hero-actions">${button('Shop Now', '/shop/')}${button('Request a Custom Creation', '/custom/', 'secondary', 'sparkles')}</div>
        ${audioControl()}
      </div>
      <a class="explore" href="#featured" aria-label="Explore featured creations">${icon('down', 19)}</a>
    </div>
  </section>
  <div class="values"><div class="shell values-inner">
    <span>Handmade with love</span>${icon('sparkle', 13)}<span>Created with passion</span>${icon('sparkle', 13)}<span>Inspired by faith</span>
  </div></div>
  ${past.length ? `<section class="shell home-section" id="featured" aria-labelledby="past-featured-title">
    ${label('Custom Inspiration')}
    <div class="section-heading"><div><h2 id="past-featured-title">Featured Past Creations</h2><p>${archiveNotice}</p></div>
      ${textLink('Explore the full gallery', '/gallery/')}</div>
    ${portfolioCards(past)}
  </section>` : ''}
  <section class="shell home-section${past.length ? ' home-stock' : ''}" id="${past.length ? 'available' : 'featured'}" aria-labelledby="featured-title">
    ${label('From the Dye Table')}
    <div class="section-heading">
      <div><h2 id="featured-title">${past.length ? 'Available in the Shop' : 'Featured Creations'}</h2><p>Original TYE DYE and wearable art, handmade by Andrew.</p></div>
      ${textLink('Explore the shop', '/shop/')}
    </div>
    ${featured.length ? productCards(featured) : emptyState('Featured pieces coming soon', 'Browse the shop by category or plan a custom creation.', 'bag')}
  </section>
  <section class="shell story-grid" aria-label="The studio and its purpose">
    ${storyCard('artist', 'Behind the Dye', 'Meet the Artist', 'Get to know Andrew, the hands and heart behind TYE DYED HIPPIE.', 'Meet Andrew', '/artist/', 'spiral')}
    ${storyCard('giving', 'Made to Give', 'Color With a Purpose', 'Handmade art with a heart for Christian ministry and community outreach.', 'Explore the purpose', '/giving/', 'heart')}
  </section>
  <section class="shell home-section gallery-home" aria-labelledby="gallery-title">
    ${label('Behind the Scenes', 'camera')}
    <div class="section-heading"><div><h2 id="gallery-title">The Creative Gallery</h2><p>From folding and tying to the first glimpse of color.</p></div>${textLink('Visit the gallery', '/gallery/')}</div>
    ${artwork.length ? mediaGallery(artwork.slice(0, 3)) : ''}
  </section>
  ${testimonials()}`;
}

function pageIntro(kicker, heading, intro, symbol) {
  return `<section class="page-intro"><div class="shell">${label(kicker, symbol)}<h1>${escape(heading)}</h1><p>${escape(intro)}</p></div></section>`;
}

function catalog(category, archiveAvailable) {
  const items = category ? available.filter(product => product.categories.includes(category.slug)) : available;
  const relatedArchive = category && portfolioCategories.find(item => item.shop === category.slug);
  const galleryLink = relatedArchive ? `${route(`gallery/${relatedArchive.slug}`)}#past-creations` : '/gallery/#past-creations';
  return `${pageIntro('Handmade TYE DYE & Wearable Art', category?.name || 'The Shop',
    category?.description || 'Explore Andrew’s original creations and browse by category.', 'bag')}
    <section class="shell inner-section" aria-labelledby="browse-heading">
      <h2 id="browse-heading" class="small-heading">Browse by category</h2>
      <nav class="filters" aria-label="Product categories">
        <a href="/shop/"${category ? '' : ' aria-current="page"'}>All creations</a>
        ${categories.map(item => `<a href="${route(`shop/${item.slug}`)}"${item === category ? ' aria-current="page"' : ''}>${escape(item.name)}</a>`).join('')}
      </nav>
      ${items.length ? productCards(items) :
        emptyState(category ? 'No pieces in this category yet' : 'No pieces listed yet',
          'Check back for new work, or start planning a custom creation.', 'bag', textLink('Explore custom creations', '/custom/'))}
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
    ...photo, caption: photo.caption || photo.title,
  }));
  if (portrait) otherPhotos.push(...studio.artistMedia);
  return `${pageIntro('The Hands Behind the Dye', 'Meet Andrew', studio.slogan, 'spiral')}
    <section class="shell inner-section writing-grid">
      <div class="prose"><h2>Meet the Artist</h2><p>Andrew is the artist behind TYE DYED HIPPIE. His original, handmade TYE DYE brings together creativity, individuality, and his faith in Jesus Christ.</p>
      ${paragraphs(studio.artistBio)}<blockquote>“${studio.artistMessage}”<cite>Andrew</cite></blockquote>${textLink('Explore the creative gallery', '/gallery/')}</div>
      ${portrait ? `<figure class="artist-portrait">${mediaAsset({ ...portrait, alt: 'Andrew in colorful overalls beside Princess Patty at a creek.' }, { sizes: portraitSizes })}<figcaption>Andrew and Princess Patty</figcaption></figure>`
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

function galleryFilters(category) {
  return `<nav class="filters" aria-label="Gallery categories">
    <a href="/gallery/#past-creations"${category ? '' : ' aria-current="page"'}>All past creations</a>
    ${portfolioCategories.map(item => `<a href="${route(`gallery/${item.slug}`)}#past-creations"${item === category ? ' aria-current="page"' : ''}>${escape(item.name)}</a>`).join('')}
  </nav>`;
}

function galleryPage(entries, category, { hasPortfolio, hasCustomers }) {
  const shopCategory = category && categories.find(item => item.slug === category.shop);
  const intro = hasPortfolio ? 'Explore Andrew’s original TYE DYE artwork and find ideas for a custom creation.'
    : 'See how folded, tied, and dyed fabric becomes one-of-a-kind wearable art.';
  return `${pageIntro('Creative Gallery', category?.name || 'The Artist’s Gallery', category?.description || intro, 'camera')}
    <section class="shell inner-section" id="past-creations" aria-labelledby="past-heading"><h2 id="past-heading">Past Creations</h2>
      ${hasPortfolio ? `<p class="archive-notice">${archiveNotice}</p>
        <div class="archive-actions">${textLink('Plan a custom creation', '/custom/')}
        ${hasCustomers ? textLink('Meet the Happy Hippies', '/gallery/happy-hippies/') : ''}
        ${shopCategory ? textLink(`Browse ${shopCategory.name.toLowerCase()} in the shop`, route(`shop/${shopCategory.slug}`)) : ''}</div>
        ${galleryFilters(category)}
        ${entries.length ? portfolioCards(entries) : emptyState('No past creations in this category yet', 'Choose another category to explore the gallery.', 'spiral')}`
      : sold.length ? productCards(sold) : emptyState('The artwork archive is coming', 'Past pieces selected for the gallery will appear here.', 'spiral', textLink('Explore custom creations', '/custom/'))}
      ${hasPortfolio && !category && sold.length ? `<h3 class="archive-subheading">Past shop listings</h3>${productCards(sold)}` : ''}
    </section>
    ${category ? '' : `<section class="shell inner-section" aria-labelledby="studio-work"><h2 id="studio-work">Behind the Scenes</h2>
      ${artwork.length ? mediaGallery(artwork) : emptyState('Studio footage will appear here', 'Look for folding, tying, dyeing, and artwork reveals as Andrew adds them.', 'camera')}
    </section>`}`;
}

function happyHippies(entries) {
  return `${pageIntro('The Artist’s Gallery', 'Happy Hippies', 'From matching family overalls to a run down the slopes, see how people wear Andrew’s handcrafted TYE DYE.', 'heart')}
    <section class="shell inner-section" aria-labelledby="customer-gallery-heading">
      <div class="section-heading"><div><h2 id="customer-gallery-heading">TYE DYE in the Wild</h2><p>${archiveNotice}</p></div>
      ${textLink('Explore past creations', '/gallery/#past-creations')}</div>
      ${portfolioCards(entries)}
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
          ${caption ? `<figcaption>${escape(caption)}</figcaption>` : ''}</figure>`;
      }).join('')}</div>
      ${isCustomer ? '' : `<p class="related-gallery">${textLink('Use this as inspiration for a custom creation', '/custom/')}</p>`}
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

const handcrafted = 'Every piece is individually handcrafted. You can request similar designs and colors, but no two creations will ever be exactly alike.';

function designPath(design) {
  return route(`designs/${design.id}`);
}

function orderLink(design, photo) {
  const query = new URLSearchParams({ design: design.id });
  if (photo) query.set('photo', photo.id);
  return `/custom/?${query}`;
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
        <div class="design-card-action">${button('Order a Custom Creation', orderLink(design), 'secondary')}</div>
      </article>`).join('')}</div>
    </section>`;
}

function signatureDetail(design) {
  return `${pageIntro('Signature Designs', design.name, design.description, 'sparkles')}
    <section class="shell inner-section signature-detail" aria-labelledby="inspiration-heading">
      <div class="section-heading"><div><h2 id="inspiration-heading">Choose Your Inspiration</h2><p>${handcrafted}</p></div>
        ${button('Order a Custom Creation', orderLink(design))}</div>
      ${design.photos.length ? `<p class="archive-notice">These photographs show previous creations. The original pieces are unavailable for purchase.</p>
        <div class="portfolio-grid">${design.photos.map((photo, index) => `<figure class="design-card">
          ${mediaAsset(photo)}
          <figcaption><a class="text-link" href="${escape(orderLink(design, photo))}" aria-label="Use photo ${index + 1} as inspiration for ${escape(design.name)}">Use this photo as inspiration ${icon('arrow', 17)}</a></figcaption>
        </figure>`).join('')}</div>`
        : '<p class="archive-notice">Andrew is preparing example photographs for this design. You can still request a custom creation.</p>'}
      <p class="related-gallery">${textLink('Browse all signature designs', '/designs/')}</p>
    </section>`;
}

function custom(inspiration, designs) {
  return `${pageIntro('Made for You', 'Custom Creations', 'Tell Andrew what you’d like him to make.', 'sparkles')}
    <section class="shell inner-section writing-grid order-layout">
      <div class="prose"><h2>Request a Custom Creation</h2><p>${handcrafted}</p>
        <p>Andrew prices each request individually based on the artwork, garment, size and quantity.</p>
        <p>${paymentMessage}</p>
        <p id="custom-availability" role="status">Checking request availability…</p>
        <form class="custom-form" id="custom-order" method="post" enctype="multipart/form-data" hidden>
          <div class="form-row">
            <label>Customer name <input name="name" required maxlength="100" autocomplete="name"></label>
            <label>Email address <input name="email" type="email" required maxlength="254" autocomplete="email"></label>
            <label>Phone number <input name="phone" type="tel" required maxlength="35" autocomplete="tel"></label>
            <label>Preferred contact method <select name="contact" required>
              <option>Email</option><option>Text</option><option>Phone call</option>
            </select></label>
            <label>Signature design <select name="design" required><option value="">Choose a design</option>
              ${designs.map(design => `<option value="${design.id}">${escape(design.name)}</option>`).join('')}</select></label>
            <label>Inspiration photograph <select name="inspiration"><option value="">No photo selected</option></select></label>
          </div>
          <figure class="selected-inspiration" id="selected-inspiration" hidden><img alt="" width="360" height="270"><figcaption></figcaption></figure>
          <div class="form-row">
            <label>Garment or product type <input name="product" required maxlength="120"></label>
            <label>Size <input name="size" required maxlength="90" placeholder="Enter a size or “Not applicable”"></label>
            <label>Quantity <input name="quantity" type="number" min="1" max="999" value="1" required></label>
            <label>Preferred colors <input name="colors" maxlength="240"></label>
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
        <div class="decorative abstract-custom" aria-hidden="true"></div>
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
  const photos = importedPhotos.map(photo => ({ ...photo, ...portfolioPhotoCopy[photo.id] }));
  const designs = designsWithPhotos(photos);
  const artistPhotos = photos.filter(photo => photo.category === 'artist');
  const customers = groupPhotos(photos.filter(photo => photo.category === 'customers'));
  const portfolio = groupPhotos(photos.filter(photo => photo.category !== 'artist' && photo.category !== 'customers'));
  const archiveOptions = { hasPortfolio: portfolio.length > 0, hasCustomers: customers.length > 0 };
  const galleryDescription = archiveOptions.hasPortfolio
    ? 'Explore Andrew’s historical TYE DYE artwork, see past creations by category, and find inspiration for a custom piece.'
    : 'Explore Andrew’s creative process, TYE DYE demonstrations, and past one-of-a-kind work.';
  return [
    { path: '/', title: studio.name, description: `Explore Andrew’s original handmade TYE DYE, wearable art, and custom creations. ${studio.slogan}`, body: home(featuredArchive(portfolio)) },
    { path: '/shop/', active: 'shop', title: 'Shop Handmade TYE DYE', description: 'Browse TYE DYED clothing, home textiles, wearable art, and other original creations from Andrew’s independent studio.', body: catalog(undefined, archiveOptions.hasPortfolio) },
    ...categories.map(category => ({ path: route(`shop/${category.slug}`), active: 'shop', title: category.name,
      description: category.description || `Browse ${category.name.toLowerCase()} from Andrew’s independent handmade TYE DYE studio.`, body: catalog(category, archiveOptions.hasPortfolio) })),
    ...[...available, ...sold].map(product => ({ path: productPath(product), active: product.status === 'sold' ? 'gallery' : 'shop', title: product.seoTitle || product.name,
      description: product.seoDescription || product.description, image: product.photos[0].src, body: productDetail(product), structuredData: productSchema(product) })),
    { path: '/artist/', active: 'artist', title: 'Meet Andrew', description: 'Meet Andrew, the independent TYE DYE artist behind TYE DYED HIPPIE, and learn about his art and faith.', body: artist(artistPhotos) },
    { path: '/gallery/', active: 'gallery', title: 'The Artist’s Gallery', description: galleryDescription, body: galleryPage(portfolio, undefined, archiveOptions) },
    ...(archiveOptions.hasPortfolio ? portfolioCategories.map(category => ({
      path: route(`gallery/${category.slug}`), active: 'gallery', title: `${category.name} · Past Creations`,
      description: category.description,
      body: galleryPage(portfolio.filter(entry => entry.category === category.slug), category, archiveOptions),
    })) : []),
    ...(customers.length ? [{ path: '/gallery/happy-hippies/', active: 'gallery', title: 'Happy Hippies',
      description: 'See Andrew’s handcrafted TYE DYE worn by families, groups, and a snowboarder in the Happy Hippies photo gallery.', body: happyHippies(customers) }] : []),
    ...[...portfolio, ...customers].map(entry => ({ path: galleryPath(entry), active: 'gallery', title: entry.title,
      description: entry.description || archiveNotice,
      body: archiveDetail(entry),
    })),
    { path: '/giving/', active: 'giving', title: 'Color With a Purpose', description: 'Learn about Andrew’s intention to support Christian ministry and community outreach through handmade TYE DYE artwork.', body: giving() },
    { path: '/designs/', active: 'designs', title: 'Signature Designs', description: 'Explore Andrew’s signature TYE DYE designs and choose a previous creation as inspiration.', body: signatureIndex(designs) },
    ...designs.map(design => ({ path: designPath(design), active: 'designs', title: design.name, description: design.description, body: signatureDetail(design) })),
    { path: '/custom/', title: 'Custom Creations', description: 'Request a one-of-a-kind TYE DYED piece with your preferred colors, patterns and garment.', script: 'custom-order.js', body: custom(portfolio.filter(entry => entry.category === 'matching-sets'), designs) },
    { path: '/owner/', title: 'Custom Orders', description: 'Manage custom creation requests.', script: 'owner-orders.js', body: ownerPage() },
    { path: '/404.html', title: 'Page Not Found', description: 'Return to the TYE DYED HIPPIE storefront.', body: `${pageIntro('Page Not Found', 'Out of the Swirl', 'This page isn’t available.', 'spiral')}<div class="shell inner-section">${button('Return to the studio', '/')}</div>` },
  ];
}

# TYE DYED HIPPIE Shop · Stage 1

The storefront preview lives in this directory. The repository's root `index.html` is the established Coming Soon page. The build uses Sharp to create padded social previews without modifying the original photos.

## Build and preview

With Node.js 22 or later, run these commands from the repository root.

```sh
npm ci
node studio/build.mjs
node studio/preview.mjs
```

The local server uses port 3000 by default. Set `PORT` to use a different port. The build recreates `studio/dist`, which is ignored by Git. The preview has page-level and HTTP `noindex, nofollow` directives, plus a restrictive `robots.txt`. Authentication for the owner preview is handled by the Cloud preview portal.

Keep development on a separate branch with the [Cloudflare Pages skip-build prefix](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/#skipping-a-build-via-a-commit-message) until Andrew approves publication. After approval, the existing Git-integrated Pages project can run `node studio/build.mjs` and serve `studio/dist` from the repository root as its build output. Review the launch URLs, replace the preview crawl rules, and add an XML sitemap before enabling indexing.

## Preview the historical photo package

Run these commands from the repository root using Python 3 with Pillow installed for the import. Stop the local preview process first if it is already using the same port.

```sh
python3 studio/import-gallery.py /path/to/TYE_DYED_HIPPIE_Shop_Gallery_CODEX.zip
node studio/build.mjs --private-gallery
node studio/preview.mjs --private-gallery
```

The importer preserves the original WebP photos, creates smaller responsive versions, and keeps only the gallery metadata used by the site. Imported photos, metadata, and `studio/dist-private` are excluded from Git. The normal build in `studio/dist` excludes the package. Serve the private build through the authenticated owner preview.

For the 123-photo expansion, extract both ZIPs to the same private staging directory, keeping the shared manifest, and run `python3 studio/import-gallery-expansion.py /path/to/staging` after the first import. The script verifies the complete set before generating optimized previews. It keeps the originals in staging and uses `content/gallery-expansion.tsv` for the reviewed gallery placement, captions and duplicate references. Rebuild with `--private-gallery` to include the expansion.

The archive uses photo and group identifiers, while the shop continues to use its existing product records. Each piece in the package is historical and unavailable for purchase. The alternate creekside portrait is retained in the private source and omitted from the rendered preview. Before public release, confirm customer permission for website display, parent or guardian consent for any pictured minors, and any required rights for third-party motifs.

Edit portfolio headings and descriptions by entry ID in `content/portfolio-copy.mjs`. Photo captions and alternative text use separate overrides keyed by photo ID, so reimporting the photo package preserves the edited copy.

## Add approved content

`content/store.mjs` contains the Available Now catalog, behind-the-scenes gallery, biography, social links, testimonials, soundtrack, and giving stories. Put approved, optimized media in `assets/`. The storefront shows Andrew’s original photographs and uses CSS for the galaxy-inspired backdrop.

Edit custom products, collections, and ordering options in `content/storefront.mjs`. Add named signature designs in `content/designs.mjs` and associate examples only after their artwork and design name have been identified.

Use **TYE DYE** and **TYE DYED** in storefront copy and page metadata. Keep conventional search terms in the private keyword master, `content/seo-keywords.private.md`, which stays out of Git and the storefront build.

- **Categories** — Edit the name, slug, order, and optional description. A published product's category slugs must match this list.
- **Products** — Supply `id`, `slug`, `name`, `description`, `categories` (slug array), `status` (`draft`, `available`, or `sold`), `quantity`, `priceMinor` (cents), `currency` (`USD`), and `photos`. Set `quantity` to 1 for a unique available piece and 0 for a sold piece. Set `featured` to include a listing on the homepage, or `showInGallery` to archive an approved sold listing. Optional fields are `size`, `measurements`, `material`, `colors`, `pattern`, `care`, `video`, `seoTitle`, and `seoDescription`.
- **Photos** — Use records with `src`, `alt`, `width`, `height`, and optional `caption`. Order product photos with the primary view first and use captions such as “Front” and “Back” where applicable. Use descriptive filenames and WebP or AVIF when practical.
- **Videos** — Use `type: 'video'`, `src`, `alt`, and optionally `poster`, `caption`, `format` (a MIME type), and `captions` (a WebVTT file). Caption spoken audio. Visitors start playback themselves.
- **Gallery and artist** — Add gallery photos or videos with `published: true` once approved. The first three gallery entries appear on the homepage. Add approved biography paragraphs in `artistBio` and images or videos in `artistMedia`. Media paths take the form `/assets/descriptive-file-name.ext`.
- **Community and giving** — Add approved public social links as `{name, url}` and testimonials as `{quote, name}`. Giving stories use `{title, paragraphs}` and should contain approved, confirmed information. Keep drafts, customer information, and operational records out of this public repository.
- **Audio** — Set `soundtrack` to `{title, src}` when a track is approved and its commercial-use rights are documented. Native playback, pause, and sound controls then appear on the homepage. Playback starts only on visitor interaction.

## Preview the Bargain Bin inventory

Run these commands from the repository root with Node.js 24 or later. Use a separate local database for the preview.

```sh
node studio/build.mjs --public-gallery
node studio/orders/import-bargain-bin.mjs --preview-db /tmp/tdh-bargain-preview
STOREFRONT_PREVIEW_DB=/tmp/tdh-bargain-preview node studio/preview.mjs --public-gallery --orders-preview
```

Open `/shop/?stock=bargain-bin`. The import uses the supplied item prices and original photos. Manage availability, mark pieces sold, and select **Stock type** in `/owner/listings/`. The stock type controls whether a listing appears under Regular Stock or Bargain Bin. The Shop category field continues to determine its product category. The existing order-request flow records inquiries. An inquiry does not reserve the item, and payments are recorded by the owner.

After the owner approves publication, let Cloudflare Pages deploy the storefront update from `main`, then select `bargain-bin` in **Publish storefront inventory** in GitHub Actions on `main`. The workflow checks the live revision and imports into the existing production shop database. For the five December 9 inventory additions, select `december-2026`. A repeat import preserves current listings and sold statuses. Keep generated SQL files out of Git.

## Operational status

The catalog, gallery, Signature Designs, and custom request workflow are usable in the owner-only preview. With `--orders-preview`, custom requests use an isolated database and capture email locally. See the [orders setup guide](orders/SETUP.md) for preview commands, provider configuration and launch verification.

The custom order dashboard supports requests, quotes, payment records and fulfillment. Product inventory, owner uploads for the shop catalog and private reporting remain separate work. Stage 3 covers approval of a hosted payment provider and store policies, inventory reservation and payment confirmation, shipping, tax, and fulfillment. Stage 4 covers moderation, launch content, SEO research, sitemap and indexing approval, and final launch verification. The preview uses the existing repository and Cloud environment. Additional infrastructure can be evaluated before any paid services are enabled.

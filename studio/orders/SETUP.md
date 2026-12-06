# Custom order launch configuration

The private storefront preview uses sample information, a persistent SQLite database, and an email capture table. The Cloud portal restricts access to the owner. Live requests use the same order handlers and SQL schema with a Cloudflare D1 binding, Turnstile, Cloudflare Access, and Resend.

## Review signature designs

`studio/content/designs.mjs` lists Andrew’s confirmed design names and the photo IDs used in the private preview. Add newly confirmed designs there with a unique URL-safe ID. Use descriptions based on the artwork and keep alternative text specific to the photograph.

The regular build excludes the supplied private gallery assets. For each design, add only cleared photos to `studio/assets` when Andrew approves their publication. Set `approvedPhotos` on the design or add a historical photo to `approvedStorefrontPhotos` in `studio/content/storefront.mjs`. Supply records with stable `id`, `src`, `alt`, `width`, `height` and optional responsive `variants`. Storefront gallery photos also need a `category` matching the original artwork. Keep the same photo IDs for the prefilled storefront links. Verify customer and parent or guardian permission and any necessary motif rights before approving a photograph. Keep the entire private output and the customer request database out of Git and public asset folders.

## Set up request storage and spam protection

1. In the existing Cloudflare account, create a D1 database for the shop and apply [schema.sql](./schema.sql). Reapply the schema when upgrading an existing database to add the completed artwork photo table. Bind it as `ORDERS_DB` to the existing Pages project. Use separate databases and provider settings for staging and production.
2. Create a Turnstile widget for the canonical storefront hostname. Set `TURNSTILE_SITE_KEY` as a Pages variable and `TURNSTILE_SECRET_KEY` as a secret. The server requires the `custom_order` action and the canonical hostname.
3. In Pages, set `SITE_ORIGIN=https://shop.tyedyedhippie.com` without a trailing slash. Keep the current production branch and Coming Soon deployment until Andrew approves the change. At launch the static build command remains `node studio/build.mjs` with output directory `studio/dist`. The generated `_worker.js` directory supplies the Pages Functions in Advanced mode.
4. Review the contact-data privacy notice, storage retention, access and deletion process before accepting real requests. Uploads accept up to three JPEG, PNG or WebP files at up to 1.5 MB each. Images are stored with the request in D1 and served only through the owner API. Do not upload a copy of D1 exports to the website.

## Configure the owner sign-in

Create a Cloudflare Access self-hosted application with routes covering `/owner`, `/owner/*`, and `/api/owner/*` on the approved storefront hostname. Add an allow policy restricted to Andrew’s verified address and require the selected identity provider’s sign-in. Use the same application audience for the page and API. Set these Pages variables to the values from that application.

- `ACCESS_ISSUER` is the Cloudflare team origin with no trailing slash, for example `https://YOUR-TEAM.cloudflareaccess.com`.
- `ACCESS_AUDIENCE` is the Access application’s audience tag.
- `ACCESS_OWNER_EMAIL` is Andrew’s approved sign-in address.

Verify an unauthenticated visitor cannot view the dashboard, API or any photo, including through the Pages aliases. The server checks the JWT signature, issuer, audience, expiry, and owner email on every protected request. Andrew can bookmark `/owner/` and use it in Safari on his iPhone.

## Configure and verify email

1. Verify the sending domain in Resend and set up the DNS records it provides. Choose the sending address for `EMAIL_FROM` and Andrew’s notification inbox for `EMAIL_OWNER_TO`. Put the sending key in the `RESEND_API_KEY` secret.
2. Configure and deploy the separate background Worker with [retry-worker.example.toml](./retry-worker.example.toml) as a starting point. Use the same D1 binding, `SITE_ORIGIN`, `EMAIL_FROM`, and `EMAIL_OWNER_TO`, and set its `RESEND_API_KEY` secret. The Worker has a five-minute cron schedule and no public route. Pages tries sending immediately after saving a request. The scheduled Worker retries due messages if the provider is unavailable. The owner can retry unsent mail after automatic attempts are used up.
3. Set `ORDERS_ENABLED=true` only in the approved environment after storage, spam protection, owner sign-in and email are configured. Submit an approved end-to-end test request. Verify that the owner email reaches Andrew and has the customer’s reply address, the inspiration photo link opens, and the customer confirmation reaches the specified test inbox. The dashboard reports provider acceptance for delivery, while inbox receipt and bounces can be checked in Resend.

Resend’s free transactional tier allows 100 messages per day and 3,000 per month at the time of implementation. Each request normally sends two messages. Set `EMAIL_CUSTOMER_CONFIRMATION=false` on Pages if you want owner notifications without a customer confirmation email. Existing queued messages still follow their stored delivery jobs. D1, Turnstile and the low-volume Pages and Worker functions can use Cloudflare’s free allowances. Review current account limits before enabling service and get approval before any paid upgrade.

- [Resend pricing](https://resend.com/pricing)
- [Cloudflare D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)
- [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- [Cloudflare Turnstile plans](https://developers.cloudflare.com/turnstile/plans/)

## Configure payment instructions

Supply verified Zelle, Venmo and Cash App business details before sharing any instructions. The optional `VERIFIED_PAYMENT_DETAILS` Pages secret is a JSON object keyed by the payment methods. Each record includes `verified: true` and an `instructions` string containing the approved information. The authenticated dashboard displays them after customer photo approval has been recorded.

No upfront payments or deposits are accepted. Andrew marks the artwork finished, uploads completed artwork photos, and shares the photos with the customer by email or text. Use the dashboard to record that the photos were sent, track approval, and record the customer’s approval. That unlocks payment recording and confirmation. The agreed product price, tax, and shipping form the quote total. The server permits Ready to Ship or Shipped only after customer approval and confirmed receipts covering the agreed total. Production, photo approval, payments, and shipping are recorded separately.

Completed artwork uploads are private. The owner dashboard accepts up to three photos per upload and prepares compatible larger files for the storage limit. If the device cannot open a format, save the photograph as a JPEG before uploading.

## Run the test workflow locally

With Node.js 24 or later and the private gallery already imported:

```sh
node studio/build.mjs --private-gallery
node studio/preview.mjs --private-gallery --orders-preview
node --test studio/orders/orders.test.mjs
```

The preview database defaults to `studio/.order-preview`, which is ignored by Git. Use `STOREFRONT_PREVIEW_DB` to select a separate local database directory. Bind this demo only to localhost or an owner-only Cloud portal. For the hosted portal, set `STOREFRONT_PREVIEW_ORIGIN` to its HTTPS origin with no trailing slash. Use test contact details and sample uploads.

## My Art in Action

Reapply `schema.sql` to the storefront’s D1 database to add the photo review table. The gallery uses the existing `ORDERS_DB` and Cloudflare Access configuration. When the shop is ready to accept photo submissions, set `GALLERY_SUBMISSIONS_ENABLED=true` with the same Turnstile site and secret keys. The upload form uses the `gallery_photo` action. The local preview uses the SQLite equivalent.

Open `/owner/gallery/` from the owner dashboard to upload up to 30 photos per batch or review submissions. Confirm the artwork and publication permission before moving a photo to Published. Use the same collection name for related photos. The homepage and gallery mosaic show up to six approved photos, with featured photos first. Move a published photo to Hidden if someone withdraws permission, or delete it when appropriate. Customer contact information and the permission record remain in the owner dashboard.

The authenticated preview displays the supplied archive as examples. Select one or more under Existing customer photographs to add them to Pending Review with their captions and collection names. Confirm permission before selecting Published. Use Hidden to remove the selected photo from the preview gallery. For the live storefront, add cleared photographs to the live review queue. Keep the original files private. Uploads are resized to a JPEG and a thumbnail, and application metadata is removed before storage. Check both sizes before publishing.

## Pricing and public release

Reapply `schema.sql` to add the pricing table. The order dashboard links to `/owner/pricing/` for prices, personal quotes, designs and availability. The public site loads the same price book. Requests store the server-calculated product subtotal and pricing revision at submission. Enter the agreed product price, shipping and any tax in the order dashboard before requesting payment after photo approval.

Build the authorized storefront release with `node studio/build.mjs --public-gallery`. The `studio/published-gallery` directory includes the approved optimized photographs and metadata used by the production build. This creates `studio/dist-release` with the optimized artwork, gallery, worker, public sitemap and robots rules. The standard and private builds stay separate. Never copy the preview database or original archive ZIPs into the deployment.

For the Git-integrated Pages project, use build command `node studio/build.mjs --public-gallery` and output directory `studio/dist-release`. Keep incoming uploads and original photographs outside the repository. Use the production D1, Access, Turnstile and Resend settings. Verify the domain without signing in to the owner portal and submit one approved test request before enabling live ordering. Keep the Coming Soon deployment available for rollback.

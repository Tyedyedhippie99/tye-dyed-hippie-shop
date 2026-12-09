# Apparel sync

The private bridge at `/api/apparel-sync/v1` verifies Ed25519 signatures using `APPAREL_SYNC_PUBLIC_KEY` and the configured canonical `SITE_ORIGIN`. The private key stays on the apparel server. The signature covers the method, path and query, timestamp, nonce, and body hash. Signed writes reject reused nonces. Existing bearer setups can use `APPAREL_SYNC_SECRET` when a public key is absent. The production release requires an existing Pages rollback target and a verified private D1 recovery point or export. Apply the additive schema and test with a separate staging database before changing production. Keep the signing key in private application storage.

Catalog and orders use stable keyset pagination. The bridge sends raw published listing photo bytes. It delegates publication to the existing validated listing editor with the existing version and edit keys. Explicit one-of-a-kind designation is distinct from physical quantity. Existing shirt listings default to reproducible; use the existing original-piece request and stock confirmation to buy a specific ready garment. The made-to-order route continues to use the pricing book and existing form rules.

Exact, unmodified custom orders may allocate equivalent finished stock after price confirmation. The transaction skips explicitly one-of-a-kind pieces. The full or partial allocation is durable and releases on an unshipped cancellation. In-person stock movements and refund records are idempotent. The bridge records refunds after their actual payment and never calls a payment provider or sends an email. Existing fulfillment rules remain in the owner order workflow.

The existing storefront test command includes the bridge tests. These tests use temporary local databases and isolated email fixtures.

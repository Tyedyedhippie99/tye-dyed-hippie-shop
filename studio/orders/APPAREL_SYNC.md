# Apparel sync

The private bridge at `/api/apparel-sync/v1` is enabled only when `APPAREL_SYNC_SECRET` is set to a dedicated secret of at least 32 characters. It requires an Authorization bearer header and the configured canonical `SITE_ORIGIN`. The production release requires an existing Pages rollback target and a private D1 export. Apply the additive schema and test with a separate staging database before changing production. Share the secret through the hosting secret stores.

Catalog and orders use stable keyset pagination. The bridge sends raw published listing photo bytes. It delegates publication to the existing validated listing editor with the existing version and edit keys. Explicit one-of-a-kind designation is distinct from physical quantity. Existing shirt listings default to reproducible; use the existing original-piece request and stock confirmation to buy a specific ready garment. The made-to-order route continues to use the pricing book and existing form rules.

Exact, unmodified custom orders may allocate equivalent finished stock after price confirmation. The transaction skips explicitly one-of-a-kind pieces. The full or partial allocation is durable and releases on an unshipped cancellation. In-person stock movements and refund records are idempotent. The bridge records refunds after their actual payment and never calls a payment provider or sends an email. Existing fulfillment rules remain in the owner order workflow.

The existing storefront test command includes the bridge tests. These tests use temporary local databases and isolated email fixtures.

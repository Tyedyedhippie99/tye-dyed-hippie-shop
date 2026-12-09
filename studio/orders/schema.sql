CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  request_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  customer TEXT NOT NULL,
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'New Request',
  management TEXT NOT NULL DEFAULT '{}',
  version INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS order_date ON orders(created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS order_photos (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  data BLOB NOT NULL
);
CREATE INDEX IF NOT EXISTS order_photo_parent ON order_photos(order_id);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  recorded_at INTEGER NOT NULL,
  confirmed_at INTEGER
);
CREATE INDEX IF NOT EXISTS payment_parent ON payments(order_id, recorded_at);

CREATE TABLE IF NOT EXISTS order_email (
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('owner', 'customer')),
  due_at INTEGER NOT NULL,
  attempt INTEGER NOT NULL DEFAULT 0,
  lease TEXT,
  sent_at INTEGER,
  provider_id TEXT,
  PRIMARY KEY (order_id, kind)
);
CREATE INDEX IF NOT EXISTS email_due ON order_email(due_at) WHERE sent_at IS NULL;

CREATE TABLE IF NOT EXISTS completed_order_photos (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  data BLOB NOT NULL,
  uploaded_at INTEGER NOT NULL,
  upload_key TEXT NOT NULL,
  sequence INTEGER NOT NULL,
  UNIQUE (order_id, upload_key, sequence)
);
CREATE INDEX IF NOT EXISTS completed_photo_parent ON completed_order_photos(order_id, uploaded_at);

CREATE TABLE IF NOT EXISTS action_photos (
  id TEXT PRIMARY KEY,
  request_key TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('customer', 'owner')),
  contact TEXT NOT NULL DEFAULT '',
  consent_at INTEGER,
  consent_version INTEGER,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'published', 'hidden')),
  caption TEXT NOT NULL DEFAULT '',
  alt TEXT NOT NULL DEFAULT '',
  group_name TEXT NOT NULL DEFAULT '',
  group_key TEXT NOT NULL DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  thumbnail BLOB NOT NULL,
  image BLOB NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  CHECK (state != 'published' OR (consent_at IS NOT NULL AND length(trim(alt)) > 0))
);
CREATE INDEX IF NOT EXISTS action_gallery_order ON action_photos(state, group_key, id);
CREATE INDEX IF NOT EXISTS action_gallery_featured ON action_photos(state, featured DESC, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS action_owner_order ON action_photos(state, created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS storefront_pricing (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  version INTEGER NOT NULL,
  settings TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shop_listings (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('draft','available','sold','reference','archived')),
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  product TEXT NOT NULL,
  design TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  option_id TEXT NOT NULL DEFAULT '',
  size TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 0,
  price INTEGER,
  custom INTEGER NOT NULL DEFAULT 1,
  edit_key TEXT NOT NULL,
  photo_ids TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX IF NOT EXISTS shop_listing_status ON shop_listings(status, created_at DESC);
CREATE TABLE IF NOT EXISTS shop_listing_stock (
  listing_id TEXT PRIMARY KEY REFERENCES shop_listings(id) ON DELETE CASCADE,
  stock_type TEXT NOT NULL CHECK (stock_type IN ('regular', 'bargain-bin'))
);
CREATE TABLE IF NOT EXISTS shop_listing_photos (
  id TEXT PRIMARY KEY,
  listing_id TEXT NOT NULL REFERENCES shop_listings(id),
  alt TEXT NOT NULL,
  published INTEGER NOT NULL DEFAULT 0,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  data BLOB NOT NULL
);
CREATE INDEX IF NOT EXISTS shop_listing_photo_parent ON shop_listing_photos(listing_id);
CREATE TABLE IF NOT EXISTS shop_listing_social_images (
  photo_id TEXT PRIMARY KEY REFERENCES shop_listing_photos(id) ON DELETE CASCADE,
  data BLOB NOT NULL
);

CREATE TABLE IF NOT EXISTS design_reference_images (
  hash TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data BLOB NOT NULL
);
CREATE TABLE IF NOT EXISTS order_design_references (
  order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  image_hash TEXT NOT NULL REFERENCES design_reference_images(hash)
);
CREATE TABLE IF NOT EXISTS reference_backfill_attempts (
  order_id TEXT PRIMARY KEY REFERENCES orders(id) ON DELETE CASCADE,
  next_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS shop_referral_counts (
  day TEXT NOT NULL,
  listing_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  visits INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, listing_id, channel)
);

CREATE TABLE IF NOT EXISTS shop_tracker_policy (
  listing_id TEXT PRIMARY KEY REFERENCES shop_listings(id),
  one_of_a_kind INTEGER NOT NULL CHECK (one_of_a_kind IN (0, 1))
);

CREATE TABLE IF NOT EXISTS shop_tracker_movements (
  id TEXT PRIMARY KEY,
  items TEXT NOT NULL,
  lease TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS shop_tracker_allocations (
  order_id TEXT NOT NULL REFERENCES orders(id),
  listing_id TEXT NOT NULL REFERENCES shop_listings(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  lease TEXT NOT NULL,
  released_at INTEGER,
  PRIMARY KEY (order_id, listing_id)
);

CREATE TABLE IF NOT EXISTS shop_tracker_refunds (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id),
  payload TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0)
);
CREATE INDEX IF NOT EXISTS shop_tracker_refund_order ON shop_tracker_refunds(order_id);

CREATE TABLE IF NOT EXISTS shop_tracker_signatures (
  nonce TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shop_tracker_signature_expiration ON shop_tracker_signatures(expires_at);

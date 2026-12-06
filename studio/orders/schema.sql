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

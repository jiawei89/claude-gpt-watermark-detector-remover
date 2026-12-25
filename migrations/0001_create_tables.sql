-- 0001_create_tables — the tables the backend contract binds to D1 (DB).
-- sessions: the site's own fallback login sessions (the mounted auth kit
-- creates its own shipsite_sessions table when the platform bridge is bound).
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_email_idx ON sessions (email);

-- orders: one row per checkout, persisted before the buyer is redirected.
-- stripe_event_id is UNIQUE: the webhook deduplicates event retries by it.
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  session_email TEXT,
  plan TEXT NOT NULL,
  provider_session_id TEXT,
  stripe_customer_id TEXT,
  stripe_event_id TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  amount_usd REAL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER
);
CREATE INDEX IF NOT EXISTS orders_session_idx ON orders (session_email, status);

-- usage_counters: per visitor, per account, per period — enforces tier
-- allowances on POST /api/rewrite and the 30 req/min rate limit.
CREATE TABLE IF NOT EXISTS usage_counters (
  visitor_id TEXT NOT NULL,
  account_email TEXT NOT NULL,
  period TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (visitor_id, account_email, period)
);

-- rewrite_inputs: cloud-rewrite inputs, deleted 7 days after creation.
CREATE TABLE IF NOT EXISTS rewrite_inputs (
  id TEXT PRIMARY KEY,
  account_email TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rewrite_inputs_expiry_idx ON rewrite_inputs (created_at);

-- shipsite_contact_messages: the contact form's messages (owner Studio inbox).
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  topic TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS contact_created_idx ON shipsite_contact_messages (created_at);

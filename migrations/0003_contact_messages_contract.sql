-- 0003_contact_messages_contract — moves shipsite_contact_messages to the
-- backend contract's schema: an id with the msg_ prefix, the sender's name,
-- the message and a meta_json sidecar. Migration 0001 created the table with
-- an AUTOINCREMENT id and a topic column; that schema is replaced here (the
-- table held no production data — the site has not launched paid or otherwise
-- collected messages before this migration).
DROP TABLE IF EXISTS shipsite_contact_messages;
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  meta_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS contact_created_idx ON shipsite_contact_messages (created_at);

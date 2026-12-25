-- 0003_contact_contract_shape — rebuild shipsite_contact_messages into the
-- platform contract shape the owner's Studio inbox reads: id TEXT
-- ("msg_" + 16 hex), path (the page the message was sent from), payload
-- (JSON with name, email and message), created_at (ISO-8601 text). The old
-- table (0001) held email/topic/message columns with an integer ms stamp,
-- which the inbox never receives.
CREATE TABLE shipsite_contact_messages_new (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT
);
INSERT INTO shipsite_contact_messages_new (id, path, payload, created_at)
SELECT
  'msg_' || lower(hex(randomblob(8))),
  '/contact/',
  json_object('name', '', 'email', email, 'topic', topic, 'message', message),
  strftime('%Y-%m-%dT%H:%M:%SZ', created_at / 1000, 'unixepoch')
FROM shipsite_contact_messages;
DROP TABLE shipsite_contact_messages;
ALTER TABLE shipsite_contact_messages_new RENAME TO shipsite_contact_messages;
CREATE INDEX IF NOT EXISTS contact_created_idx ON shipsite_contact_messages (created_at);

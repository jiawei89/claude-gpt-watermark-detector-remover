-- 0004_contact_restore_columns — shipsite_contact_messages goes back to the
-- 0001 column shape (email, topic, message, epoch-ms created_at) that
-- backend/api.mjs writes and reads. Rows stored in the 0003 payload shape
-- are converted back: email/topic/message come out of the payload JSON and
-- created_at returns to an epoch-millisecond integer.
CREATE TABLE shipsite_contact_messages_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL,
  topic TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
INSERT INTO shipsite_contact_messages_new (email, topic, message, created_at)
SELECT
  json_extract(payload, '$.email'),
  COALESCE(json_extract(payload, '$.topic'), ''),
  COALESCE(json_extract(payload, '$.message'), ''),
  CAST(strftime('%s', created_at) AS INTEGER) * 1000
FROM shipsite_contact_messages
WHERE json_extract(payload, '$.email') IS NOT NULL;
DROP TABLE shipsite_contact_messages;
ALTER TABLE shipsite_contact_messages_new RENAME TO shipsite_contact_messages;
CREATE INDEX IF NOT EXISTS contact_created_idx ON shipsite_contact_messages (created_at);

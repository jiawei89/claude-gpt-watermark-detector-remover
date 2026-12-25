-- Migration 0002: the platform's aggregate event log (migration 0001 creates
-- the auth, payment, usage, rewrite-input and contact tables).
--
-- Rows: client kit events (page_view, task_start/complete/error, cta_click, …)
-- posted to POST /api/_site/events in aggregate mode, and server-only
-- trial_task settlement rows written by backend/trial-task.mjs when a metered
-- cloud rewrite settles. Aggregate mode stores no identifiers: sid stays
-- empty and attempt_id / checkout references never reach props.

CREATE TABLE IF NOT EXISTS shipsite_events (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  path        TEXT NOT NULL DEFAULT '/',
  props       TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL,
  sid         TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_shipsite_events_name_time
  ON shipsite_events (name, occurred_at);

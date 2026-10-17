CREATE TABLE IF NOT EXISTS manual_posts (
  id TEXT PRIMARY KEY,
  url TEXT NOT NULL CHECK (length(url) <= 500),
  published_at TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '' CHECK (length(caption) <= 5000),
  cell_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  value TEXT NOT NULL CHECK (length(value) <= 32),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_manual_posts_published_at
  ON manual_posts (published_at DESC, created_at DESC);

-- Green Squares schema — auto-applied on deploy (netlify/database/migrations/).
CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  year INT NOT NULL DEFAULT 2026,
  stats JSONB NOT NULL,
  review JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reviews_username_idx ON reviews (username, created_at DESC);

CREATE TABLE IF NOT EXISTS github_cache (
  username TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

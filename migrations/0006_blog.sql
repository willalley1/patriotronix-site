-- Blog drafts, published posts, media metadata and the publish/upload audit log.
-- Seed Markdown in content/blog/ stays the public fallback; D1 is the live
-- source once a post is saved from /admin/blog or the Muse API.

CREATE TABLE blog_posts (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  date TEXT NOT NULL,
  author TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '',
  cover_url TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'published')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  published_at INTEGER,
  created_by TEXT NOT NULL,
  updated_by TEXT NOT NULL,
  published_by TEXT
);

CREATE INDEX blog_posts_status_date_idx ON blog_posts (status, date DESC);

CREATE TABLE blog_media (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('image', 'video', 'audio')),
  mime TEXT NOT NULL,
  ext TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  width INTEGER,
  height INTEGER,
  alt TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL CHECK (visibility IN ('draft', 'public')),
  post_slug TEXT,
  uploaded_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  variants_json TEXT NOT NULL DEFAULT '[]'
);

CREATE INDEX blog_media_visibility_idx ON blog_media (visibility);
CREATE INDEX blog_media_post_idx ON blog_media (post_slug);

CREATE TABLE blog_audit (
  id TEXT PRIMARY KEY,
  at INTEGER NOT NULL,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT ''
);

CREATE INDEX blog_audit_at_idx ON blog_audit (at DESC);

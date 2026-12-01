-- Official announcements (お知らせ) shown on the app's ニュース page.
-- Read-only through the API. Only the site admin adds posts, with `npm run news` (scripts/post-news.mjs),
-- which writes here using the admin's own Cloudflare login.

CREATE TABLE IF NOT EXISTS news_posts (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    category     TEXT    NOT NULL CHECK (category IN ('important', 'notice', 'update', 'event')),
    title        TEXT    NOT NULL,
    body         TEXT    NOT NULL,
    pinned       INTEGER NOT NULL DEFAULT 0,  -- 1 = always shown at the top
    published_at INTEGER NOT NULL,            -- unix seconds
    hidden       INTEGER NOT NULL DEFAULT 0   -- 1 = taken down
);
CREATE INDEX IF NOT EXISTS news_posts_list ON news_posts (hidden, pinned DESC, published_at DESC);

-- Events posted by signed-in users on the website (イベントを作る). They show on the イベント page and map
-- alongside the sample events built into the app. owner_id is the account's users.owner_id.

CREATE TABLE IF NOT EXISTS user_events (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id        TEXT    NOT NULL,
    nickname        TEXT    NOT NULL,           -- the poster's nickname when they posted
    title           TEXT    NOT NULL,
    organizer       TEXT    NOT NULL,
    categories      TEXT    NOT NULL,           -- comma-separated keys, e.g. "sign-language,social"
    has_interpreter INTEGER NOT NULL DEFAULT 0,
    starts_at       TEXT    NOT NULL,           -- Japan time, "2027-01-16T13:00:00+09:00"
    online          INTEGER NOT NULL DEFAULT 0, -- 1 = online, no place
    prefecture      TEXT,
    address         TEXT,
    venue           TEXT,
    lat             REAL,
    lon             REAL,
    description     TEXT    NOT NULL DEFAULT '',
    url             TEXT,
    created_at      INTEGER NOT NULL,
    hidden          INTEGER NOT NULL DEFAULT 0  -- 1 = deleted by the poster (kept for review)
);
CREATE INDEX IF NOT EXISTS user_events_list  ON user_events (hidden, starts_at);
CREATE INDEX IF NOT EXISTS user_events_owner ON user_events (owner_id, created_at);

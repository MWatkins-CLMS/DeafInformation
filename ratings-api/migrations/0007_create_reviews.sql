-- Written reviews (口コミ) for places on the website: hospitals, schools, events and work events.
-- Every review has both 良かった点 (pros) and 気になった点 (cons), an overall 1-5 score, and optional 1-5 scores
-- for deaf access (scores: JSON object, e.g. {"sign":4,"writing":5}). One review per account per place;
-- writing again replaces it. Hidden after enough reports from different people, or when its author deletes it.
CREATE TABLE IF NOT EXISTS reviews (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    place_id    TEXT    NOT NULL,
    owner_id    TEXT    NOT NULL,              -- the account's owner_id
    nickname    TEXT    NOT NULL,
    stars       INTEGER NOT NULL,              -- 1-5
    scores      TEXT    NOT NULL DEFAULT '{}',
    pros        TEXT    NOT NULL,
    cons        TEXT    NOT NULL,
    visited     TEXT,                          -- 'YYYY-MM' (optional): when the reviewer went
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL,
    hidden      INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX IF NOT EXISTS reviews_place_owner ON reviews (place_id, owner_id);
CREATE INDEX IF NOT EXISTS reviews_place ON reviews (place_id, hidden, created_at DESC);

CREATE TABLE IF NOT EXISTS review_reports (
    review_id  INTEGER NOT NULL,
    owner_id   TEXT    NOT NULL,               -- the reporter (account or device)
    reason     TEXT    NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (review_id, owner_id)
);

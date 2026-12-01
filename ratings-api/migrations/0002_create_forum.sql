-- Forum for the app's 困っている page: questions, answers, helpful votes and reports.
-- device_id is the same anonymous random ID the app uses for ratings; nickname is what other users see.

CREATE TABLE IF NOT EXISTS forum_questions (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id          TEXT    NOT NULL,
    nickname           TEXT    NOT NULL,
    category           TEXT    NOT NULL,
    title              TEXT    NOT NULL,
    body               TEXT    NOT NULL,
    created_at         INTEGER NOT NULL,
    accepted_answer_id INTEGER,              -- the answer the asker marked as 解決した (solved)
    hidden             INTEGER NOT NULL DEFAULT 0  -- 1 after enough reports, or deleted by the author
);
CREATE INDEX IF NOT EXISTS forum_questions_created ON forum_questions (hidden, created_at DESC);
CREATE INDEX IF NOT EXISTS forum_questions_device  ON forum_questions (device_id, created_at);

CREATE TABLE IF NOT EXISTS forum_answers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    question_id INTEGER NOT NULL REFERENCES forum_questions (id),
    device_id   TEXT    NOT NULL,
    nickname    TEXT    NOT NULL,
    body        TEXT    NOT NULL,
    created_at  INTEGER NOT NULL,
    hidden      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS forum_answers_question ON forum_answers (question_id, hidden);
CREATE INDEX IF NOT EXISTS forum_answers_device   ON forum_answers (device_id, created_at);

-- 役に立った (helpful) votes. One per device per post; voting again removes it. No down-votes.
CREATE TABLE IF NOT EXISTS forum_votes (
    target_type TEXT    NOT NULL CHECK (target_type IN ('question', 'answer')),
    target_id   INTEGER NOT NULL,
    device_id   TEXT    NOT NULL,
    created_at  INTEGER NOT NULL,
    PRIMARY KEY (target_type, target_id, device_id)
);

-- 通報 (reports). One per device per post. A post is hidden once it has 3 reports.
CREATE TABLE IF NOT EXISTS forum_reports (
    target_type TEXT    NOT NULL CHECK (target_type IN ('question', 'answer')),
    target_id   INTEGER NOT NULL,
    device_id   TEXT    NOT NULL,
    reason      TEXT    NOT NULL,
    created_at  INTEGER NOT NULL,
    PRIMARY KEY (target_type, target_id, device_id)
);

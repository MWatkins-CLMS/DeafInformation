-- 公式プロフィール: the hospital, school or organiser behind a place can claim its profile page (src/claims.ts).
-- status: 'code'     started; the claimant has a code to put on the place's own website
--         'review'   waiting for ManoLink staff (site_verified = 1 when the code was found on the website)
--         'approved' verified: ✓ badge, official message, replies to reviews
--         'rejected' / 'revoked'  decided by staff (note says why)
CREATE TABLE IF NOT EXISTS place_claims (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    place_id        TEXT    NOT NULL,
    owner_id        TEXT    NOT NULL,              -- the claimant's account (users.owner_id)
    org_name        TEXT    NOT NULL,              -- shown on the badge and replies
    role            TEXT    NOT NULL,              -- the claimant's position; only staff see it
    website         TEXT    NOT NULL,              -- https address of the place's own website
    code            TEXT    NOT NULL,
    status          TEXT    NOT NULL DEFAULT 'code',
    site_verified   INTEGER NOT NULL DEFAULT 0,
    last_checked_at INTEGER NOT NULL DEFAULT 0,
    message         TEXT    NOT NULL DEFAULT '',   -- official message on the profile
    note            TEXT    NOT NULL DEFAULT '',   -- from staff to the claimant
    decided_by      TEXT,                          -- owner_id of the staff account
    decided_at      INTEGER,
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS place_claims_place_owner ON place_claims (place_id, owner_id);
-- Only one verified owner per place
CREATE UNIQUE INDEX IF NOT EXISTS place_claims_approved ON place_claims (place_id) WHERE status = 'approved';
CREATE INDEX IF NOT EXISTS place_claims_status ON place_claims (status, updated_at);

-- A verified place's reply to a review (one per review). Shown only while its claim is approved.
CREATE TABLE IF NOT EXISTS review_replies (
    review_id  INTEGER PRIMARY KEY,
    claim_id   INTEGER NOT NULL,
    body       TEXT    NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    hidden     INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS reply_reports (
    review_id  INTEGER NOT NULL,
    owner_id   TEXT    NOT NULL,
    reason     TEXT    NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (review_id, owner_id)
);

-- 'staff' decide claims and reports; 'admin' also choose the staff (src/staff.ts). Admins are set by hand (README.md).
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'staff', 'admin'));

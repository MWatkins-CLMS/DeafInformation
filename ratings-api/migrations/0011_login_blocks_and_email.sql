-- 5 wrong passwords block sign-in for a user name for a while, and warn the owner by email (src/auth.ts, src/mail.ts).

-- Optional. email is only ever an address whose owner opened the link we sent there; until then it waits in email_pending.
ALTER TABLE users ADD COLUMN email TEXT;
ALTER TABLE users ADD COLUMN email_pending TEXT;

-- Also holds names that don't exist, so a block doesn't reveal which names do.
CREATE TABLE IF NOT EXISTS login_blocks (
    username TEXT    PRIMARY KEY COLLATE NOCASE,
    until    INTEGER NOT NULL
);

-- Links sent by email. Only the SHA-256 hash of the token is stored.
-- 'confirm': this address is mine. 'unlock': lets the owner sign in (with the password) while the name is blocked.
CREATE TABLE IF NOT EXISTS email_tokens (
    token_hash TEXT    PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users (id),
    kind       TEXT    NOT NULL CHECK (kind IN ('confirm', 'unlock')),
    email      TEXT    NOT NULL,
    tries      INTEGER NOT NULL DEFAULT 0,  -- wrong passwords used with an 'unlock' link
    expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS email_tokens_user ON email_tokens (user_id, kind);

-- Mail sent in the last day, to keep anyone from using us to flood an inbox. address is a SHA-256 hash.
CREATE TABLE IF NOT EXISTS mail_log (
    kind    TEXT    NOT NULL,
    address TEXT    NOT NULL,
    at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS mail_log_at ON mail_log (at);

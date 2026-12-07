-- Accounts (website ログイン / 新規登録). No email address is stored: you sign in with a user name and password.
-- owner_id is the ID that ratings and forum posts are saved under (the same column the anonymous device ID
-- goes in). At sign-up it is the browser's current device ID, so what that browser already rated or posted
-- moves into the account. While signed in, the server uses owner_id in place of whatever device ID was sent.

CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    nickname      TEXT    NOT NULL,
    password_hash TEXT    NOT NULL,  -- PBKDF2-SHA256, base64
    salt          TEXT    NOT NULL,  -- base64, 16 random bytes
    iterations    INTEGER NOT NULL,
    owner_id      TEXT    NOT NULL UNIQUE,
    created_at    INTEGER NOT NULL
);

-- Sign-in sessions. Only the SHA-256 hash of the token is stored, so a leaked database can't be used to sign in.
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT    PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users (id),
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);

-- Failed sign-ins, to slow down password guessing (see MAX_FAILED_LOGINS in src/auth.ts).
CREATE TABLE IF NOT EXISTS login_failures (
    username TEXT    NOT NULL COLLATE NOCASE,
    at       INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS login_failures_user ON login_failures (username, at);

-- Accounts made in the last day, to limit how many come from one network (src/signup-guard.ts). Rows are deleted
-- after 24 hours. network is a SHA-256 hash of the IP address (IPv6: its /64), not linked to the account.
CREATE TABLE IF NOT EXISTS signup_log (
    network TEXT    NOT NULL,
    at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS signup_log_at ON signup_log (at);

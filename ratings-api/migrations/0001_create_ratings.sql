-- One row per (clinic, device). Rating again overwrites the row.
CREATE TABLE IF NOT EXISTS ratings (
    clinic_id  TEXT    NOT NULL,
    device_id  TEXT    NOT NULL,
    stars      INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (clinic_id, device_id)
);

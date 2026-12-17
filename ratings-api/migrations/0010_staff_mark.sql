-- ✓ スタッフ mark: 1 when a staff member or admin posted as staff (src/names.ts). It records who they were when they
-- wrote it, so it stays after someone leaves the staff; the admin goes through their posts instead (src/staff.ts).
ALTER TABLE forum_questions ADD COLUMN as_staff INTEGER NOT NULL DEFAULT 0;
ALTER TABLE forum_answers   ADD COLUMN as_staff INTEGER NOT NULL DEFAULT 0;
ALTER TABLE reviews         ADD COLUMN as_staff INTEGER NOT NULL DEFAULT 0;
ALTER TABLE user_events     ADD COLUMN as_staff INTEGER NOT NULL DEFAULT 0;

-- When the admin removed someone from the staff (NULL: never staff, or staff now). Their posts can still be checked.
ALTER TABLE users ADD COLUMN staff_removed_at INTEGER;
-- The admin who hid an event (NULL: not hidden, or deleted by its poster). Other posts keep this in their reports.
ALTER TABLE user_events ADD COLUMN hidden_by TEXT;

-- 通報: a report no longer hides a post by itself. ManoLink staff decide (src/reports.ts), and the decision is kept here.
-- resolved_at NULL = waiting for staff. resolution: 'hide' (post hidden) or 'keep' (post stays).
ALTER TABLE forum_reports  ADD COLUMN resolved_at INTEGER;
ALTER TABLE forum_reports  ADD COLUMN resolved_by TEXT;
ALTER TABLE forum_reports  ADD COLUMN resolution  TEXT;
ALTER TABLE review_reports ADD COLUMN resolved_at INTEGER;
ALTER TABLE review_reports ADD COLUMN resolved_by TEXT;
ALTER TABLE review_reports ADD COLUMN resolution  TEXT;
ALTER TABLE reply_reports  ADD COLUMN resolved_at INTEGER;
ALTER TABLE reply_reports  ADD COLUMN resolved_by TEXT;
ALTER TABLE reply_reports  ADD COLUMN resolution  TEXT;

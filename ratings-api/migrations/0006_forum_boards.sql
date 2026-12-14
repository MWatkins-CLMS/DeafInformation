-- Boards for the forum: 'trouble' is the 困っている page (questions and answers, as before), 'community' is
-- the website's コミュニティ page (opinions and discussion topics). Existing posts are all 困っている posts.
ALTER TABLE forum_questions ADD COLUMN board TEXT NOT NULL DEFAULT 'trouble';
CREATE INDEX IF NOT EXISTS forum_questions_board ON forum_questions (board, hidden, created_at DESC);

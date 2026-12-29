-- 005_content_length_limits.sql
--
-- raise_post_comment_length_limits (2026-09-26) added 10,000 / 5,000 character
-- limits for posts and comments, matching the counters in the app, but the older
-- 2,000 character checks were left in place and still win. Replace them with
-- checks that only reject empty text.
--
-- Idempotent: safe to run more than once.

alter table public.posts drop constraint if exists posts_content_check;
alter table public.posts
  add constraint posts_content_check check (length(trim(both from content)) > 0);

alter table public.post_comments drop constraint if exists post_comments_content_check;
alter table public.post_comments
  add constraint post_comments_content_check check (length(trim(both from content)) > 0);

-- 004_account_deletion.sql
--
-- In-app account deletion (Apple guideline 5.1.1(v)).
--
-- The app used to delete only the profiles row, and RLS has no DELETE policy on
-- profiles, so nothing was removed. This adds delete_my_account(), which deletes
-- the caller's auth user; the existing foreign keys cascade to the profile and
-- everything that belongs to it. Uploaded photos are removed by the app through
-- the Storage API, because SQL deletes on storage.objects are blocked.
--
-- Three things on the live database would make that cascade fail:
--
--   1. events.created_by has no ON DELETE action. Events are kept, without author.
--   2. restrict_cross_profile_updates() rejects the follower counters that
--      sync_follow_counts() maintains on the other member's profile. (This also
--      makes following someone fail today.)
--   3. recompute_edu_enrollment_progress() re-inserts an enrollment for the
--      member being deleted when their progress rows are removed.
--
-- Idempotent: safe to run more than once.

alter table public.events drop constraint if exists events_created_by_fkey;
alter table public.events
  add constraint events_created_by_fkey
  foreign key (created_by) references public.profiles(id) on delete set null;

create or replace function public.restrict_cross_profile_updates()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  old_j jsonb;
  new_j jsonb;
begin
  if auth.uid() is distinct from old.id then
    old_j := to_jsonb(old) - 'is_admin' - 'updated_at';
    new_j := to_jsonb(new) - 'is_admin' - 'updated_at';

    -- Points and follower counters are maintained by triggers, which update the
    -- profile from inside a trigger (depth > 1).
    if pg_trigger_depth() > 1 then
      old_j := old_j - 'points' - 'followers_count' - 'following_count';
      new_j := new_j - 'points' - 'followers_count' - 'following_count';
    end if;

    if old_j is distinct from new_j then
      raise exception 'Admins may only change admin status on other users'' profiles, not other fields';
    end if;
  end if;

  return new;
end;
$function$;

create or replace function public.recompute_edu_enrollment_progress()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_course_id uuid;
  v_total integer;
  v_passed integer;
  v_percent integer;
begin
  -- The member is being deleted: there is no enrollment left to maintain.
  if tg_op = 'DELETE' and not exists (select 1 from public.profiles where id = old.user_id) then
    return old;
  end if;

  -- Find the course this module belongs to
  select course_id into v_course_id
  from public.edu_modules
  where id = coalesce(new.module_id, old.module_id);

  if v_course_id is null then
    return coalesce(new, old);
  end if;

  -- Total published modules in the course
  select count(*) into v_total
  from public.edu_modules
  where course_id = v_course_id and is_published;

  -- Passed modules by this user in the course
  select count(*) into v_passed
  from public.edu_user_progress p
  join public.edu_modules m on m.id = p.module_id
  where m.course_id = v_course_id
    and p.user_id = coalesce(new.user_id, old.user_id)
    and p.quiz_passed;

  if v_total = 0 then
    v_percent := 0;
  else
    v_percent := round((v_passed::numeric / v_total::numeric) * 100);
  end if;

  -- Upsert the enrollment row with the new percentage
  insert into public.edu_enrollments (user_id, course_id, progress_percent, completed_at)
  values (
    coalesce(new.user_id, old.user_id),
    v_course_id,
    v_percent,
    case when v_percent >= 100 then now() else null end
  )
  on conflict (user_id, course_id) do update
    set progress_percent = excluded.progress_percent,
        completed_at = case
          when excluded.progress_percent >= 100 and public.edu_enrollments.completed_at is null then now()
          when excluded.progress_percent < 100 then null
          else public.edu_enrollments.completed_at
        end;

  return coalesce(new, old);
end;
$function$;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  -- Someone has to be left to review reports.
  if exists (select 1 from public.profiles where id = v_uid and is_admin)
     and not exists (select 1 from public.profiles where id <> v_uid and is_admin) then
    raise exception 'Cannot delete the last remaining admin';
  end if;

  delete from auth.users where id = v_uid;
  if not found then
    raise exception 'Account not found';
  end if;
end;
$function$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

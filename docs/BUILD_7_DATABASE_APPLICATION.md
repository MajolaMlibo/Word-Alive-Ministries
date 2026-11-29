# Build 7 database application

Status: prepared for review. No production SQL has been run from this branch.

Apply the three migrations only in the `word-alive-prod` Supabase project and only after the read-only preflight below returns the expected results. Run them one at a time, in this order:

1. `202611270003_study_comments.sql`
2. `202611270004_multiple_reading_plans.sql`
3. `202611270005_content_pagination.sql`

## Before running anything

1. Open the Supabase dashboard for **word-alive-prod** and open **SQL Editor**.
2. Paste and run the read-only preflight query below. It does not change data, permissions, or configuration.
3. Do not run a migration if any object in its group is already present. That indicates a previous or partial deployment that needs review first.
4. Before migration 004, review the plan list. Migration 004 makes **every existing plan** Required. It is correct for the current 2026 and 2027 annual plans, but should not be run until any other existing plan has been deliberately reviewed.

```sql
-- Read-only Build 7 preflight. Expected: NULL/false for every object check
-- before its matching migration is applied.
select
  to_regtype('public.study_comment_status') as study_comment_status_type,
  to_regclass('public.study_comments') as study_comments_table,
  to_regclass('public.study_comments_visible_thread_cursor_idx') as study_comments_visible_thread_cursor_index,
  to_regclass('public.study_comments_author_created_idx') as study_comments_author_created_index,
  to_regclass('public.study_comments_moderation_cursor_idx') as study_comments_moderation_cursor_index,
  to_regprocedure('public.is_study_comment_moderator()') as is_study_comment_moderator,
  to_regprocedure('public.submit_study_comment(uuid,text)') as submit_study_comment,
  to_regprocedure('public.study_comment_page(uuid,timestamp with time zone,uuid)') as study_comment_page,
  to_regprocedure('public.study_comment_moderation_page(text,timestamp with time zone,uuid)') as study_comment_moderation_page,
  to_regprocedure('public.set_study_comment_visibility(uuid,boolean)') as set_study_comment_visibility,
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'study_comments'
      and policyname = 'study_comments_read'
  ) as study_comments_read_policy,
  exists (
    select 1 from pg_class
    where oid = to_regclass('public.study_comments')
      and relrowsecurity
  ) as study_comments_rls_enabled;

select
  to_regtype('public.reading_plan_enrollment_mode') as reading_plan_enrollment_mode_type,
  to_regtype('public.reading_plan_membership_status') as reading_plan_membership_status_type,
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'reading_plans'
      and column_name = 'enrollment_mode'
  ) as reading_plans_has_enrollment_mode,
  to_regclass('public.reading_plan_memberships') as reading_plan_memberships_table,
  to_regclass('public.reading_plan_memberships_member_active_idx') as reading_plan_memberships_member_active_index,
  to_regprocedure('public.prevent_published_plan_enrollment_mode_change()') as prevent_published_plan_enrollment_mode_change,
  to_regprocedure('public.join_reading_plan(uuid)') as join_reading_plan,
  to_regprocedure('public.leave_reading_plan(uuid)') as leave_reading_plan,
  exists (
    select 1
    from pg_trigger trigger_row
    join pg_class table_row on table_row.oid = trigger_row.tgrelid
    join pg_namespace schema_row on schema_row.oid = table_row.relnamespace
    where schema_row.nspname = 'public'
      and table_row.relname = 'reading_plan_memberships'
      and trigger_row.tgname = 'reading_plan_memberships_set_updated_at'
      and not trigger_row.tgisinternal
  ) as membership_updated_at_trigger,
  exists (
    select 1
    from pg_trigger trigger_row
    join pg_class table_row on table_row.oid = trigger_row.tgrelid
    join pg_namespace schema_row on schema_row.oid = table_row.relnamespace
    where schema_row.nspname = 'public'
      and table_row.relname = 'reading_plans'
      and trigger_row.tgname = 'protect_published_plan_enrollment_mode'
      and not trigger_row.tgisinternal
  ) as published_plan_mode_protection_trigger,
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'reading_plan_memberships'
      and policyname = 'reading_plan_memberships_read_own_or_manager'
  ) as reading_plan_memberships_policy,
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'daily_readings'
      and policyname = 'daily_readings_read_for_visible_plan'
  ) as new_daily_readings_visibility_policy;

-- Required existing helpers for migration 004. Expected: true for both.
select
  to_regprocedure('public.set_updated_at()') is not null as set_updated_at_exists,
  to_regprocedure('public.is_content_manager()') is not null as is_content_manager_exists;

select
  exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and indexname = 'bible_verse_saves_user_updated_cursor_idx'
  ) as bible_verse_saves_cursor_index,
  exists (
    select 1
    from pg_indexes
    where schemaname = 'public'
      and indexname = 'bible_studies_published_date_cursor_idx'
  ) as bible_studies_published_cursor_index;

-- Review this before migration 004. Do not expose member information.
select name, plan_year, status
from public.reading_plans
order by plan_year, name;
```

For the first two result sets, every table, type, function, index, trigger, and policy check must be `NULL` or `false`. The two helper checks must be `true`. Both pagination-index checks must be `false`. If one item differs, stop and send the result for review rather than trying to repair it manually.

## Apply and review each migration

### 1. Study comments (003)

Copy the entire contents of `supabase/migrations/202611270003_study_comments.sql` into SQL Editor and select **Run**. A successful result should show no SQL error.

Then run this read-only check:

```sql
select
  to_regclass('public.study_comments') as study_comments_table,
  to_regprocedure('public.submit_study_comment(uuid,text)') as submit_study_comment,
  to_regprocedure('public.study_comment_page(uuid,timestamp with time zone,uuid)') as study_comment_page,
  to_regprocedure('public.study_comment_moderation_page(text,timestamp with time zone,uuid)') as study_comment_moderation_page,
  to_regprocedure('public.set_study_comment_visibility(uuid,boolean)') as set_study_comment_visibility;
```

Expected: every value is present (not `NULL`). Stop if it is not.

For a fuller access-control check, run:

```sql
select
  exists (
    select 1 from pg_class
    where oid = to_regclass('public.study_comments')
      and relrowsecurity
  ) as rls_enabled,
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'study_comments'
      and policyname = 'study_comments_read'
  ) as member_read_policy_exists,
  coalesce(
    has_function_privilege(
      'authenticated',
      to_regprocedure('public.submit_study_comment(uuid,text)'),
      'EXECUTE'
    ),
    false
  ) as member_can_use_comment_rpc,
  not has_table_privilege('anon', 'public.study_comments', 'SELECT') as anon_cannot_read_table_directly;
```

Expected: all four values are `true`.

### 2. Multiple reading plans (004)

Copy the entire contents of `supabase/migrations/202611270004_multiple_reading_plans.sql` into SQL Editor and select **Run**.

Then run this read-only check:

```sql
select name, plan_year, status, enrollment_mode
from public.reading_plans
order by plan_year, name;

select
  to_regclass('public.reading_plan_memberships') as reading_plan_memberships_table,
  to_regprocedure('public.join_reading_plan(uuid)') as join_reading_plan,
  to_regprocedure('public.leave_reading_plan(uuid)') as leave_reading_plan;
```

Expected: the 2026 and 2027 plans show `required`; the table and both functions are present. An empty membership table is expected at first. Stop and seek a decision if an unexpected plan was changed to Required.

For a fuller access-control check, run:

```sql
select
  exists (
    select 1 from pg_class
    where oid = to_regclass('public.reading_plan_memberships')
      and relrowsecurity
  ) as membership_rls_enabled,
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'reading_plan_memberships'
      and policyname = 'reading_plan_memberships_read_own_or_manager'
  ) as membership_policy_exists,
  exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'daily_readings'
      and policyname = 'daily_readings_read_for_visible_plan'
  ) as new_reading_visibility_policy_exists,
  coalesce(
    has_function_privilege(
      'authenticated',
      to_regprocedure('public.join_reading_plan(uuid)'),
      'EXECUTE'
    ),
    false
  ) as member_can_join_optional_plan,
  coalesce(
    has_function_privilege(
      'authenticated',
      to_regprocedure('public.leave_reading_plan(uuid)'),
      'EXECUTE'
    ),
    false
  ) as member_can_leave_optional_plan,
  to_regclass('public.one_published_reading_per_date') is null as old_unique_index_removed;
```

Expected: all six values are `true`.

### 3. Content pagination indexes (005)

Copy the entire contents of `supabase/migrations/202611270005_content_pagination.sql` into SQL Editor and select **Run**.

Then run this read-only check:

```sql
select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and indexname in (
    'bible_verse_saves_user_updated_cursor_idx',
    'bible_studies_published_date_cursor_idx'
  )
order by indexname;
```

Expected: exactly the two named indexes appear.

## App checks after the database work

1. Reload the app and open Calendar. The missing-plan warning should be gone.
2. Confirm 2026 and 2027 show as **Required**, with no Join button.
3. Create a temporary optional plan only if a content administrator intends to test that workflow; then confirm it can be joined and left.
4. Open a current or past published study, post a suitable named comment, and confirm it appears immediately. Use a non-production test account where possible.
5. Do not run `supabase db push` automatically after manual SQL Editor application. Record the three successful migration names and reconcile migration history first, otherwise a later command may try to apply them again.

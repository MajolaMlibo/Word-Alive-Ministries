# Study expiry and comment deletion

Status: prepared and locally tested. No production SQL has been run.

This release contains two database migrations. Apply them to `word-alive-prod` only after the pull request has been reviewed and before merging its app code into `main`.

1. `202611290006_study_expiry.sql` adds an optional study expiry date. A published study stays available through that date and is hidden from members afterwards. Existing studies are unchanged because their expiry date starts as empty.
2. `202611290007_delete_own_study_comment.sql` allows a signed-in member to remove only their own study comment. It does not grant direct delete access to the comments table.

The optional reminder the day before a study expires is deliberately not included. A reliable reminder needs a scheduled server-side job, approved message wording, and device-alert consent; it should not be inferred from the expiry field alone.

## Read-only preflight

Open the `word-alive-prod` Supabase SQL Editor and run this query first:

```sql
select
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'bible_studies'
      and column_name = 'expires_on'
  ) as expiry_column_exists,
  to_regprocedure('public.delete_own_study_comment(uuid)') as delete_own_study_comment,
  to_regclass('public.study_comments') as study_comments_table,
  to_regprocedure('public.is_study_schedule_manager()') as study_schedule_manager;
```

Expected before application:

- `expiry_column_exists`: `false`
- `delete_own_study_comment`: `NULL`
- `study_comments_table` and `study_schedule_manager`: present

If any expected value differs, stop and review it before applying a migration.

## Apply one at a time

1. Copy the full contents of `202611290006_study_expiry.sql` into SQL Editor and select **Run**.
2. Run the first post-check below.
3. Copy the full contents of `202611290007_delete_own_study_comment.sql` into a fresh SQL Editor query and select **Run**.
4. Run the second post-check below.

### Post-check after 006

```sql
select
  exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'bible_studies'
      and column_name = 'expires_on'
  ) as expiry_column_exists,
  exists (
    select 1
    from pg_constraint
    where conname = 'bible_studies_expires_on_after_study_date'
  ) as valid_expiry_date_rule,
  exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'bible_studies'
      and policyname = 'bible_studies_read'
  ) as study_visibility_policy_exists;
```

Expected: all three values are `true`.

### Post-check after 007

```sql
select
  to_regprocedure('public.delete_own_study_comment(uuid)') as delete_own_study_comment,
  coalesce(
    has_function_privilege(
      'authenticated',
      to_regprocedure('public.delete_own_study_comment(uuid)'),
      'EXECUTE'
    ),
    false
  ) as members_can_use_delete_function,
  not has_table_privilege('authenticated', 'public.study_comments', 'DELETE') as direct_comment_delete_is_denied;
```

Expected: the function is present; both boolean checks are `true`.

## App checks

1. In **More → Admin → Studies**, edit a study and set an expiry date. The date cannot be before the study date.
2. Confirm the study remains available through its expiry date and is no longer visible to an ordinary member on the following day.
3. Post a comment as a member, choose **Delete comment**, confirm it disappears, and confirm another member cannot delete it.
4. In Expo Go, confirm the compact bell is visible and explains that alerts require the installed app. Test actual alerts only in a standalone build.

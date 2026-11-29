# Admin comment deletion

Status: prepared and locally tested. No production SQL has been run.

This release adds a permanent **Delete permanently** action to the Admin comment screen. It is available only to pastors and administrators, shows a confirmation first, and cannot be undone. Members still have only the ability to delete their own comments.

It also refreshes an open Study comment list when a member returns to that screen, so an Admin hide or restore does not remain stale in the app.

## Read-only preflight

In the `word-alive-prod` Supabase SQL Editor, run:

```sql
select
  to_regclass('public.study_comments') as study_comments_table,
  to_regprocedure('public.is_study_comment_moderator()') as moderator_check,
  to_regprocedure('public.delete_study_comment_as_moderator(uuid)') as moderator_delete_function;
```

Expected before application: the table and moderator check are present; `moderator_delete_function` is `NULL`.

## Apply and verify

1. Copy all of `202611290008_delete_study_comment_as_moderator.sql` into a fresh SQL Editor query and select **Run**.
2. Run this read-only post-check:

```sql
select
  to_regprocedure('public.delete_study_comment_as_moderator(uuid)') as moderator_delete_function,
  coalesce(
    has_function_privilege(
      'authenticated',
      to_regprocedure('public.delete_study_comment_as_moderator(uuid)'),
      'EXECUTE'
    ),
    false
  ) as authenticated_can_call_function,
  not has_table_privilege('authenticated', 'public.study_comments', 'DELETE') as direct_comment_delete_is_denied;
```

Expected: the function is present and both boolean values are `true`.

## Manual checks after the pull request is merged

1. In Admin → Comments, hide a visible comment, then restore it.
2. Return to Study and reopen that study; the refreshed list must show the restored comment.
3. In Admin → Comments, use **Delete permanently**, confirm the warning, and verify the comment is gone after refresh.
4. Confirm ordinary members cannot see the Admin delete action or delete another member’s comment.

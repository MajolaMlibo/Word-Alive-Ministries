-- Members can remove only their own comments. Direct table deletes remain denied.
begin;

create function public.delete_own_study_comment(target_comment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to delete a comment.' using errcode = '28000';
  end if;

  delete from public.study_comments
  where id = target_comment
    and author_id = auth.uid();

  if not found then
    raise exception 'Comment not found.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.delete_own_study_comment(uuid) from public, anon;
grant execute on function public.delete_own_study_comment(uuid) to authenticated;

commit;

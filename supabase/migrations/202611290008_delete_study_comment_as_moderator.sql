-- Pastors and administrators can permanently remove a study comment after review.
-- Member self-deletion remains restricted to the comment author.
begin;

create function public.delete_study_comment_as_moderator(target_comment uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_study_comment_moderator() then
    raise exception 'Access denied' using errcode = '42501';
  end if;

  delete from public.study_comments
  where id = target_comment;

  if not found then
    raise exception 'Comment not found.' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.delete_study_comment_as_moderator(uuid) from public, anon;
grant execute on function public.delete_study_comment_as_moderator(uuid) to authenticated;

commit;

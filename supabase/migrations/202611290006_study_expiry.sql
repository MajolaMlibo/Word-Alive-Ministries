-- Let ministry staff set an optional study expiry date. Published studies stay
-- available through that South African calendar date and are then hidden from members.
begin;

alter table public.bible_studies
  add column expires_on date;

alter table public.bible_studies
  add constraint bible_studies_expires_on_after_study_date
  check (expires_on is null or expires_on >= study_date);

drop policy if exists bible_studies_read on public.bible_studies;
create policy bible_studies_read on public.bible_studies
  for select to authenticated
  using (
    public.is_study_schedule_manager()
    or (
      status = 'published'
      and study_date <= timezone('Africa/Johannesburg', now())::date
      and (
        expires_on is null
        or expires_on >= timezone('Africa/Johannesburg', now())::date
      )
    )
  );

-- Comments follow the same expiry rule. Ministry staff retain moderation access.
drop policy if exists study_comments_read on public.study_comments;
create policy study_comments_read on public.study_comments
  for select to authenticated
  using (
    public.is_study_comment_moderator()
    or (
      author_id = auth.uid()
      and exists (
        select 1
        from public.bible_studies study
        where study.id = study_id
          and study.status = 'published'
          and study.study_date <= timezone('Africa/Johannesburg', now())::date
          and (study.expires_on is null or study.expires_on >= timezone('Africa/Johannesburg', now())::date)
      )
    )
    or (
      status = 'visible'
      and exists (
        select 1
        from public.bible_studies study
        where study.id = study_id
          and study.status = 'published'
          and study.study_date <= timezone('Africa/Johannesburg', now())::date
          and (study.expires_on is null or study.expires_on >= timezone('Africa/Johannesburg', now())::date)
      )
    )
  );

create or replace function public.submit_study_comment(target_study uuid, message text)
returns table(
  id uuid,
  study_id uuid,
  author_name text,
  body text,
  created_at timestamptz,
  is_hidden boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  cleaned text;
  compact text;
  saved public.study_comments;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to comment.' using errcode = '28000';
  end if;

  if coalesce(message, '') ~ '[[:cntrl:]]' then
    raise exception 'Comments cannot contain control characters.' using errcode = '22021';
  end if;

  cleaned := btrim(regexp_replace(coalesce(message, ''), '[[:space:]]+', ' ', 'g'));
  if char_length(cleaned) < 1 or char_length(cleaned) > 1200 then
    raise exception 'Comments must contain between 1 and 1200 characters.' using errcode = '22023';
  end if;
  if cleaned ~* '(https?://|www\.)' then
    raise exception 'Links are not allowed in study comments.' using errcode = '22023';
  end if;

  compact := regexp_replace(lower(cleaned), '[^a-z]+', '', 'g');
  if compact ~ '(fuck|shit|bitch|bastard|asshole|dick|cunt|pussy|whore|slut|nigg(er|a))' then
    raise exception 'Please revise the language in this comment.' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.bible_studies study
    where study.id = target_study
      and study.status = 'published'
      and study.study_date <= timezone('Africa/Johannesburg', now())::date
      and (study.expires_on is null or study.expires_on >= timezone('Africa/Johannesburg', now())::date)
  ) then
    raise exception 'Comments are available only for published studies that have not expired.' using errcode = 'P0002';
  end if;

  select existing_comment.* into saved
  from public.study_comments existing_comment
  where existing_comment.study_id = target_study
    and existing_comment.author_id = auth.uid()
    and existing_comment.body = cleaned
    and existing_comment.created_at > clock_timestamp() - interval '2 minutes'
  order by existing_comment.created_at desc, existing_comment.id desc
  limit 1;
  if found then
    return query select saved.id, saved.study_id, saved.author_name, saved.body,
      saved.created_at, saved.status = 'hidden';
    return;
  end if;

  if (
    select count(*)
    from public.study_comments recent_comment
    where recent_comment.author_id = auth.uid()
      and recent_comment.created_at > clock_timestamp() - interval '10 minutes'
  ) >= 5 then
    raise exception 'Please wait before posting another comment.' using errcode = '42901';
  end if;

  insert into public.study_comments (study_id, author_id, author_name, body)
  select target_study, profile.id,
    coalesce(nullif(btrim(concat_ws(' ', profile.name, profile.surname)), ''), 'Member'),
    cleaned
  from public.profiles profile
  where profile.id = auth.uid()
  returning * into saved;

  if not found then
    raise exception 'Your profile is unavailable. Please sign in again.' using errcode = 'P0002';
  end if;

  return query select saved.id, saved.study_id, saved.author_name, saved.body,
    saved.created_at, false;
end;
$$;

revoke all on function public.submit_study_comment(uuid, text) from public, anon;
grant execute on function public.submit_study_comment(uuid, text) to authenticated;

commit;

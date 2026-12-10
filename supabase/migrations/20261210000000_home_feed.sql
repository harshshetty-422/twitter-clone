begin;

create index posts_feed_order on public.posts (created_at desc, id desc);

create function public.home_feed(p_created_at timestamptz default null, p_id uuid default null)
returns table (id uuid, content text, created_at timestamptz, author_id uuid,
  author_username text, author_display_name text, author_avatar_url text)
language plpgsql stable security invoker set search_path = ''
as $$
begin
  if (p_created_at is null) <> (p_id is null) then
    raise exception 'Cursor parameters must be supplied together' using errcode = '22023';
  end if;
  return query
    select p.id, p.content, p.created_at, a.id, a.username, a.display_name, a.avatar_url
    from public.posts as p
    join public.profiles as a on a.id = p.user_id
    where (p.user_id = (select auth.uid()) or exists (
      select 1 from public.follows as f
      where f.follower_id = (select auth.uid()) and f.following_id = p.user_id
    ))
    and (p_created_at is null or (p.created_at, p.id) < (p_created_at, p_id))
    order by p.created_at desc, p.id desc
    limit 21;
end;
$$;

revoke all on function public.home_feed(timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.home_feed(timestamptz, uuid) to authenticated;

commit;

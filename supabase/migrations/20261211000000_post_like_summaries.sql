-- Batched exact counts and caller-relative state, under the caller's RLS.
begin;
create function public.post_like_summaries(p_post_ids uuid[])
returns table (post_id uuid, like_count bigint, is_liked boolean)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_post_ids is null or cardinality(p_post_ids) > 20 or array_position(p_post_ids, null) is not null then
    raise exception 'Invalid post IDs' using errcode = '22023';
  end if;
  return query
    select p.id, count(l.user_id), coalesce(bool_or(l.user_id = (select auth.uid())), false)
    from public.posts p left join public.likes l on l.post_id = p.id
    where p.id = any(p_post_ids)
    group by p.id;
end;
$$;
revoke all on function public.post_like_summaries(uuid[]) from public, anon, authenticated;
grant execute on function public.post_like_summaries(uuid[]) to authenticated;
commit;

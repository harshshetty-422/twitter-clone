-- Review and verify in an isolated project before any manual application.
begin;

-- Existing replies may have no key; new replies must provide one.
alter table public.replies add column idempotency_key uuid;
alter table public.replies add constraint replies_idempotency_key_required
  check (idempotency_key is not null) not valid;
create unique index replies_user_id_idempotency_key_key
  on public.replies (user_id, idempotency_key);
grant insert (idempotency_key) on public.replies to authenticated;

-- Count in PostgreSQL rather than fetching rows through the Data API limit.
create function public.post_reply_counts(p_post_ids uuid[])
returns table (post_id uuid, reply_count bigint)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_post_ids is null or cardinality(p_post_ids) > 20 or array_position(p_post_ids, null) is not null then
    raise exception 'Invalid post IDs' using errcode = '22023';
  end if;
  return query
    select p.id, count(r.id)
    from public.posts p left join public.replies r on r.post_id = p.id
    where p.id = any(p_post_ids)
    group by p.id;
end;
$$;
revoke all on function public.post_reply_counts(uuid[]) from public, anon, authenticated;
grant execute on function public.post_reply_counts(uuid[]) to authenticated;
commit;

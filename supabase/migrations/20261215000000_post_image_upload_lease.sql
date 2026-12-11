-- Additive follow-up. Apply only after isolated review and verification.
begin;
create function private.media_post_upload_intent(p_owner uuid, p_key uuid, p_checksum text, p_public_id text, p_token uuid)
returns table(asset_id uuid, state text, owns_upload boolean, lease_ms integer)
language plpgsql security definer set search_path = '' as $$
declare result record;
begin
  select * into strict result from private.media_intent(p_owner, 'post', p_key, p_checksum, p_public_id, p_token);
  return query select a.id, a.state,
    (a.state = 'uploading' and o.lease_token = p_token and o.lease_until > pg_catalog.clock_timestamp()),
    greatest(0, least(120000, floor(extract(epoch from (o.lease_until - pg_catalog.clock_timestamp())) * 1000)))::integer
  from private.media_assets a join private.media_upload_operations o on o.asset_id = a.id
  where a.id = result.asset_id and o.owner_id = p_owner and o.purpose = 'post' and o.operation_key = p_key;
end $$;
revoke all on function private.media_post_upload_intent(uuid,uuid,text,text,uuid) from public, anon, authenticated, media_backend;
grant execute on function private.media_post_upload_intent(uuid,uuid,text,text,uuid) to media_backend;
create function public.post_image_summaries(p_post_ids uuid[])
returns table(post_id uuid, image_url text, image_alt_text text)
language plpgsql stable security invoker set search_path = '' as $$
begin
  if p_post_ids is null or cardinality(p_post_ids) > 21 or array_position(p_post_ids, null) is not null then raise exception 'Invalid post ids' using errcode = '22023'; end if;
  return query select p.id, p.image_url, p.image_alt_text from public.posts p where p.id = any(p_post_ids) and p.image_url is not null;
end $$;
revoke all on function public.post_image_summaries(uuid[]) from public, anon, authenticated;
grant execute on function public.post_image_summaries(uuid[]) to authenticated;
commit;

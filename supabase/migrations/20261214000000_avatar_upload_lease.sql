-- Apply only after review and isolated verification. The previous migration is unchanged.
begin;
create function private.media_avatar_upload_intent(p_owner uuid, p_key uuid, p_checksum text, p_public_id text, p_token uuid)
returns table(asset_id uuid, state text, owns_upload boolean, lease_ms integer, operation_complete boolean)
language plpgsql security definer set search_path = '' as $$
declare result record;
begin
  -- media_intent holds a transaction-scoped lock on owner/purpose/key.
  select * into strict result from private.media_intent(p_owner, 'avatar', p_key, p_checksum, p_public_id, p_token);
  return query select a.id, a.state,
    (a.state = 'uploading' and o.lease_token = p_token and o.lease_until > pg_catalog.clock_timestamp()),
    greatest(0, least(120000, floor(extract(epoch from (o.lease_until - pg_catalog.clock_timestamp())) * 1000)))::integer,
    exists (select 1 from private.media_avatar_operations op where op.owner_id = p_owner and op.operation_key = p_key and op.asset_id = a.id)
  from private.media_assets a join private.media_upload_operations o on o.asset_id = a.id
  where a.id = result.asset_id and o.owner_id = p_owner and o.purpose = 'avatar' and o.operation_key = p_key;
end $$;
revoke all on function private.media_avatar_upload_intent(uuid,uuid,text,text,uuid) from public, anon, authenticated, media_backend;
grant execute on function private.media_avatar_upload_intent(uuid,uuid,text,text,uuid) to media_backend;
commit;

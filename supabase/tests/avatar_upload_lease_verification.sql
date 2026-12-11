-- Run only after the follow-up migration on an isolated disposable project.
-- Fixture writes roll back. Never run on main.
begin;
do $$ begin
  if current_user <> 'postgres' then raise exception 'Requires isolated project owner'; end if;
  if has_function_privilege('authenticated','private.media_avatar_upload_intent(uuid,uuid,text,text,uuid)','execute') or not has_function_privilege('media_backend','private.media_avatar_upload_intent(uuid,uuid,text,text,uuid)','execute') then raise exception 'Incorrect function grants'; end if;
  if exists(select 1 from auth.users where id = '85000000-0000-4000-8000-000000000001' or email = 'avatar-lease@example.invalid') then raise exception 'Fixture collision'; end if;
end $$;
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values('85000000-0000-4000-8000-000000000001','avatar-lease@example.invalid',now(),false);
insert into public.profiles(id,username,display_name) values('85000000-0000-4000-8000-000000000001','avatar_test','Avatar');
do $$ declare a record; b record; begin
  select * into a from private.media_avatar_upload_intent('85000000-0000-4000-8000-000000000001','86000000-0000-4000-8000-000000000001',repeat('a',64),'twitter-clone/development/avatar/85000000-0000-4000-8000-000000000001/87000000-0000-4000-8000-000000000001','88000000-0000-4000-8000-000000000001');
  select * into b from private.media_avatar_upload_intent('85000000-0000-4000-8000-000000000001','86000000-0000-4000-8000-000000000001',repeat('a',64),'twitter-clone/development/avatar/85000000-0000-4000-8000-000000000001/87000000-0000-4000-8000-000000000002','88000000-0000-4000-8000-000000000002');
  if not a.owns_upload or b.owns_upload or a.asset_id <> b.asset_id then raise exception 'Lease replay failed'; end if;
  update private.media_upload_operations set lease_until = now() - interval '1 second' where asset_id = a.asset_id;
  select * into b from private.media_avatar_upload_intent('85000000-0000-4000-8000-000000000001','86000000-0000-4000-8000-000000000001',repeat('a',64),'twitter-clone/development/avatar/85000000-0000-4000-8000-000000000001/87000000-0000-4000-8000-000000000003','88000000-0000-4000-8000-000000000003');
  if b.owns_upload then raise exception 'Expired lease acquired'; end if;
  begin perform private.media_avatar_upload_intent('85000000-0000-4000-8000-000000000001','86000000-0000-4000-8000-000000000001',repeat('b',64),'twitter-clone/development/avatar/85000000-0000-4000-8000-000000000001/87000000-0000-4000-8000-000000000004','88000000-0000-4000-8000-000000000004'); raise exception 'Conflicting checksum accepted'; exception when unique_violation then null; end;
  update private.media_assets set state = 'cleanup_pending' where id = a.asset_id;
  insert into private.media_avatar_operations(owner_id, operation_key, asset_id) values ('85000000-0000-4000-8000-000000000001','86000000-0000-4000-8000-000000000001',a.asset_id);
  select * into b from private.media_avatar_upload_intent('85000000-0000-4000-8000-000000000001','86000000-0000-4000-8000-000000000001',repeat('a',64),'twitter-clone/development/avatar/85000000-0000-4000-8000-000000000001/87000000-0000-4000-8000-000000000005','88000000-0000-4000-8000-000000000005');
  if not b.operation_complete or b.owns_upload then raise exception 'Completed operation replay failed'; end if;
end $$;
rollback;
-- Run independent simultaneous transactions with the same owner/key and
-- different tokens in two sessions before acceptance; exactly one may own.

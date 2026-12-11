-- Disposable isolated database only; transaction rolls back test fixtures.
begin;
do $$ begin
  if current_user <> 'postgres' then raise exception 'Requires isolated project owner'; end if;
  if has_function_privilege('authenticated','private.media_post_upload_intent(uuid,uuid,text,text,uuid)','execute') or not has_function_privilege('media_backend','private.media_post_upload_intent(uuid,uuid,text,text,uuid)','execute') then raise exception 'Unexpected grants'; end if;
  if has_function_privilege('anon','public.post_image_summaries(uuid[])','execute') or not has_function_privilege('authenticated','public.post_image_summaries(uuid[])','execute') then raise exception 'Unexpected image summary grants'; end if;
  if exists (select 1 from auth.users where id = '89000000-0000-4000-8000-000000000001' or email = 'post-lease@example.invalid') then raise exception 'Fixture collision'; end if;
end $$;
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values ('89000000-0000-4000-8000-000000000001','post-lease@example.invalid',now(),false);
insert into public.profiles(id,username,display_name) values ('89000000-0000-4000-8000-000000000001','post_lease','Post');
do $$ declare a record; b record; begin
  select * into a from private.media_post_upload_intent('89000000-0000-4000-8000-000000000001','8a000000-0000-4000-8000-000000000001',repeat('a',64),'twitter-clone/development/post/89000000-0000-4000-8000-000000000001/8b000000-0000-4000-8000-000000000001','8c000000-0000-4000-8000-000000000001');
  select * into b from private.media_post_upload_intent('89000000-0000-4000-8000-000000000001','8a000000-0000-4000-8000-000000000001',repeat('a',64),'twitter-clone/development/post/89000000-0000-4000-8000-000000000001/8b000000-0000-4000-8000-000000000002','8c000000-0000-4000-8000-000000000002');
  if not a.owns_upload or b.owns_upload or a.asset_id <> b.asset_id then raise exception 'Lease replay failed'; end if;
  update private.media_upload_operations set lease_until = now() - interval '1 second' where asset_id = a.asset_id;
  select * into b from private.media_post_upload_intent('89000000-0000-4000-8000-000000000001','8a000000-0000-4000-8000-000000000001',repeat('a',64),'twitter-clone/development/post/89000000-0000-4000-8000-000000000001/8b000000-0000-4000-8000-000000000003','8c000000-0000-4000-8000-000000000003');
  if b.owns_upload then raise exception 'Expired lease acquired'; end if;
end $$;
insert into public.posts(id,user_id,content,idempotency_key,image_url,image_public_id,image_alt_text) values ('8d000000-0000-4000-8000-000000000001','89000000-0000-4000-8000-000000000001','','8e000000-0000-4000-8000-000000000001','https://res.cloudinary.com/example/test','fixture-image','photo');
insert into private.media_assets(id,owner_id,purpose,public_id,state,delivery_url,width,height,attachment_id) values ('8f000000-0000-4000-8000-000000000001','89000000-0000-4000-8000-000000000001','post','fixture-image','attached','https://res.cloudinary.com/example/test',1,1,'8d000000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','89000000-0000-4000-8000-000000000001',true), set_config('request.jwt.claims','{"sub":"89000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ begin
  if not exists(select 1 from public.post_image_summaries(array['8d000000-0000-4000-8000-000000000001'::uuid]) where image_alt_text = 'photo') then raise exception 'Missing image summary'; end if;
  begin perform public.post_image_summaries(array_fill('8d000000-0000-4000-8000-000000000001'::uuid,array[22])); raise exception 'Oversize accepted'; exception when sqlstate '22023' then null; end;
  delete from public.posts where id = '8d000000-0000-4000-8000-000000000001';
end $$;
reset role;
do $$ begin if not exists(select 1 from private.media_cleanup_jobs where asset_id = '8f000000-0000-4000-8000-000000000001') then raise exception 'Deletion did not queue cleanup'; end if; end $$;
rollback;
-- Independent two-session concurrent execution remains required.

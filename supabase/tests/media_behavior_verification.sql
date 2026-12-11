-- Disposable isolated Supabase project only. Never run on main. Rollback fixtures.
begin;
do $$ begin
  if current_user <> 'postgres' then raise exception 'Requires isolated project owner'; end if;
  if exists(select 1 from auth.users where id in ('81000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000002') or email in ('media-a@example.invalid','media-b@example.invalid')) or exists(select 1 from public.profiles where username in ('media_test_a','media_test_b')) then raise exception 'Fixture collision'; end if;
  if has_function_privilege('anon','public.create_media_post(uuid,text,uuid,text)','execute') or has_function_privilege('authenticated','private.media_complete(uuid,uuid,text,integer,integer)','execute') then raise exception 'Unexpected privilege'; end if;
end $$;
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values
('81000000-0000-4000-8000-000000000001','media-a@example.invalid',now(),false),
('81000000-0000-4000-8000-000000000002','media-b@example.invalid',now(),false);
insert into public.profiles(id,username,display_name) values
('81000000-0000-4000-8000-000000000001','media_test_a','A'),('81000000-0000-4000-8000-000000000002','media_test_b','B');
insert into private.media_assets(id,owner_id,purpose,public_id,state,delivery_url,width,height,ready_at) values
('82000000-0000-4000-8000-000000000001','81000000-0000-4000-8000-000000000001','post','test-post-a','ready','https://res.cloudinary.com/example/a',1,1,now()),
('82000000-0000-4000-8000-000000000002','81000000-0000-4000-8000-000000000001','avatar','test-avatar-a','ready','https://res.cloudinary.com/example/b',1,1,now()),
('82000000-0000-4000-8000-000000000003','81000000-0000-4000-8000-000000000002','post','test-post-b','ready','https://res.cloudinary.com/example/c',1,1,now());
set local role authenticated;
select set_config('request.jwt.claim.sub','81000000-0000-4000-8000-000000000001',true), set_config('request.jwt.claims','{"sub":"81000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ declare p uuid; begin
  p := public.create_media_post('83000000-0000-4000-8000-000000000001','','82000000-0000-4000-8000-000000000001','alt');
  if p <> public.create_media_post('83000000-0000-4000-8000-000000000001','','82000000-0000-4000-8000-000000000001','alt') then raise exception 'Replay mismatch'; end if;
  begin perform public.create_media_post('83000000-0000-4000-8000-000000000001','changed','82000000-0000-4000-8000-000000000001','alt'); raise exception 'Conflict accepted'; exception when unique_violation then null; end;
  begin perform public.create_media_post('83000000-0000-4000-8000-000000000002','','82000000-0000-4000-8000-000000000003',null); raise exception 'Cross-owner accepted'; exception when insufficient_privilege then null; end;
  perform public.set_media_avatar('84000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000002');
  perform public.set_media_avatar('84000000-0000-4000-8000-000000000002',null);
  perform public.set_media_avatar('84000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000002');
  if (select avatar_url from public.profiles where id = auth.uid()) is not null then raise exception 'Old replay restored avatar'; end if;
  delete from public.posts where id = p;
end $$;
reset role;
do $$ begin
  if (select count(*) from private.media_cleanup_jobs where asset_id in ('82000000-0000-4000-8000-000000000001','82000000-0000-4000-8000-000000000002')) <> 2 then raise exception 'Missing cleanup jobs'; end if;
end $$;
rollback;

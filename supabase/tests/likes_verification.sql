-- Run only on an isolated disposable Supabase project after the migration.
-- Submit the entire script together. On error, confirm rollback before retrying.
begin;
do $$ begin
 if current_user <> 'postgres' then raise exception 'Run as postgres on the isolated test project'; end if;
 if exists (select 1 from auth.users where id='77000000-0000-4000-8000-000000000003') then raise exception 'Non-onboarded test identity collision'; end if;
 if has_function_privilege('anon','public.post_like_summaries(uuid[])','EXECUTE') or not has_function_privilege('authenticated','public.post_like_summaries(uuid[])','EXECUTE') or exists (select 1 from pg_proc p, lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where p.oid='public.post_like_summaries(uuid[])'::regprocedure and a.grantee=0 and a.privilege_type='EXECUTE') then raise exception 'Unexpected function privileges'; end if;
 if not exists (select 1 from pg_proc where oid='public.post_like_summaries(uuid[])'::regprocedure and not prosecdef and provolatile='s' and proconfig @> array['search_path=""']) then raise exception 'Unexpected function security configuration'; end if;
 if exists (select 1 from auth.users where id in ('77000000-0000-4000-8000-000000000001','77000000-0000-4000-8000-000000000002') or email in ('likes-a@example.invalid','likes-b@example.invalid'))
 or exists (select 1 from public.profiles where id in ('77000000-0000-4000-8000-000000000001','77000000-0000-4000-8000-000000000002') or username in ('likes_test_a','likes_test_b'))
 or exists (select 1 from public.posts where id='88000000-0000-4000-8000-000000000001' or idempotency_key='99000000-0000-4000-8000-000000000001') then raise exception 'Fixture collision'; end if;
end $$;
insert into auth.users(id,email,email_confirmed_at,is_anonymous) values
 ('77000000-0000-4000-8000-000000000001','likes-a@example.invalid',now(),false),
 ('77000000-0000-4000-8000-000000000002','likes-b@example.invalid',now(),false);
insert into public.profiles(id,username,display_name) values
 ('77000000-0000-4000-8000-000000000001','likes_test_a','A'),
 ('77000000-0000-4000-8000-000000000002','likes_test_b','B');
insert into public.posts(id,user_id,content,idempotency_key) values
 ('88000000-0000-4000-8000-000000000001','77000000-0000-4000-8000-000000000001','fixture','99000000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub','77000000-0000-4000-8000-000000000002',true), set_config('request.jwt.claims','{"sub":"77000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
insert into public.likes(user_id,post_id) values ('77000000-0000-4000-8000-000000000002','88000000-0000-4000-8000-000000000001') on conflict (user_id,post_id) do nothing;
insert into public.likes(user_id,post_id) values ('77000000-0000-4000-8000-000000000002','88000000-0000-4000-8000-000000000001') on conflict (user_id,post_id) do nothing;
do $$ begin
 if not exists (select 1 from public.post_like_summaries(array['88000000-0000-4000-8000-000000000001'::uuid]) where like_count=1 and is_liked) then raise exception 'Liked summary incorrect'; end if;
 begin perform * from public.post_like_summaries(array_fill('88000000-0000-4000-8000-000000000001'::uuid,array[21])); raise exception 'Oversized batch accepted'; exception when sqlstate '22023' then null; end;
 begin perform * from public.post_like_summaries(array[null::uuid]); raise exception 'Null ID accepted'; exception when sqlstate '22023' then null; end;
 begin insert into public.likes(user_id,post_id) values ('77000000-0000-4000-8000-000000000001','88000000-0000-4000-8000-000000000001'); raise exception 'Cross-user insert allowed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','77000000-0000-4000-8000-000000000001',true), set_config('request.jwt.claims','{"sub":"77000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ begin
 if not exists (select 1 from public.post_like_summaries(array['88000000-0000-4000-8000-000000000001'::uuid]) where like_count=1 and not is_liked) then raise exception 'Viewer isolation incorrect'; end if;
 if (select count(*) from public.notifications where type='like' and actor_id='77000000-0000-4000-8000-000000000002') <> 1 then raise exception 'Expected one notification'; end if;
 delete from public.likes where user_id='77000000-0000-4000-8000-000000000002' and post_id='88000000-0000-4000-8000-000000000001';
 if not exists (select 1 from public.post_like_summaries(array['88000000-0000-4000-8000-000000000001'::uuid]) where like_count=1) then raise exception 'Cross-user delete succeeded'; end if;
end $$;
select set_config('request.jwt.claim.sub','77000000-0000-4000-8000-000000000002',true), set_config('request.jwt.claims','{"sub":"77000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
delete from public.likes where user_id='77000000-0000-4000-8000-000000000002' and post_id='88000000-0000-4000-8000-000000000001';
delete from public.likes where user_id='77000000-0000-4000-8000-000000000002' and post_id='88000000-0000-4000-8000-000000000001';
do $$ begin if not exists (select 1 from public.post_like_summaries(array['88000000-0000-4000-8000-000000000001'::uuid]) where like_count=0 and not is_liked) then raise exception 'Unlike summary incorrect'; end if; end $$;
select set_config('request.jwt.claim.sub','77000000-0000-4000-8000-000000000003',true), set_config('request.jwt.claims','{"sub":"77000000-0000-4000-8000-000000000003","role":"authenticated"}',true);
do $$ begin if exists (select 1 from public.post_like_summaries(array['88000000-0000-4000-8000-000000000001'::uuid])) then raise exception 'Non-onboarded caller saw a summary'; end if; end $$;
reset role;
do $$ begin if exists (select 1 from public.notifications where type='like' and actor_id='77000000-0000-4000-8000-000000000002') then raise exception 'Unlike notification not removed'; end if; end $$;
set local role anon;
do $$ begin begin perform * from public.post_like_summaries(array['88000000-0000-4000-8000-000000000001'::uuid]); raise exception 'Anonymous execution allowed'; exception when insufficient_privilege then null; end; end $$;
reset role;
select 'Likes checks passed; transaction will roll back' as result;
rollback;

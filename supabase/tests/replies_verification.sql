-- Isolated disposable project only, after reviewing and applying the reply migration.
-- Submit together; on error, confirm the transaction was rolled back.
begin;
do $$ begin
  if current_user <> 'postgres' then raise exception 'Run as postgres in an isolated test project'; end if;
  if has_function_privilege('anon', 'public.post_reply_counts(uuid[])', 'execute')
    or not has_function_privilege('authenticated', 'public.post_reply_counts(uuid[])', 'execute')
    or exists (select 1 from pg_proc p, lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
      where p.oid = 'public.post_reply_counts(uuid[])'::regprocedure and a.grantee = 0 and a.privilege_type = 'EXECUTE')
    then raise exception 'Unexpected count function permissions'; end if;
  if not exists (select 1 from pg_proc where oid = 'public.post_reply_counts(uuid[])'::regprocedure
    and not prosecdef and provolatile = 's' and proconfig @> array['search_path=""'])
    then raise exception 'Unexpected count function security configuration'; end if;
  if exists (select 1 from auth.users where id in ('71000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000002', '71000000-0000-4000-8000-000000000003') or email in ('reply-a@example.invalid', 'reply-b@example.invalid'))
    or exists (select 1 from public.profiles where id in ('71000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000002', '71000000-0000-4000-8000-000000000003') or username in ('reply_test_a', 'reply_test_b'))
    or exists (select 1 from public.posts where id = '72000000-0000-4000-8000-000000000001' or idempotency_key = '73000000-0000-4000-8000-000000000001')
    or exists (select 1 from public.replies where idempotency_key = '74000000-0000-4000-8000-000000000001')
    then raise exception 'Fixture collision'; end if;
end $$;
insert into auth.users(id, email, email_confirmed_at, is_anonymous) values
  ('71000000-0000-4000-8000-000000000001', 'reply-a@example.invalid', now(), false),
  ('71000000-0000-4000-8000-000000000002', 'reply-b@example.invalid', now(), false);
insert into public.profiles(id, username, display_name) values
  ('71000000-0000-4000-8000-000000000001', 'reply_test_a', 'A'),
  ('71000000-0000-4000-8000-000000000002', 'reply_test_b', 'B');
insert into public.posts(id, user_id, content, idempotency_key) values
  ('72000000-0000-4000-8000-000000000001', '71000000-0000-4000-8000-000000000001', 'Fixture', '73000000-0000-4000-8000-000000000001');
set local role authenticated;
select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000002', true),
  set_config('request.jwt.claims', '{"sub":"71000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
insert into public.replies(user_id, post_id, content, idempotency_key) values
  ('71000000-0000-4000-8000-000000000002', '72000000-0000-4000-8000-000000000001', 'Reply', '74000000-0000-4000-8000-000000000001')
  on conflict (user_id, idempotency_key) do nothing;
insert into public.replies(user_id, post_id, content, idempotency_key) values
  ('71000000-0000-4000-8000-000000000002', '72000000-0000-4000-8000-000000000001', 'Reply', '74000000-0000-4000-8000-000000000001')
  on conflict (user_id, idempotency_key) do nothing;
do $$ begin
  if not exists (select 1 from public.post_reply_counts(array['72000000-0000-4000-8000-000000000001'::uuid]) where reply_count = 1) then raise exception 'Reply count or replay incorrect'; end if;
  begin perform * from public.post_reply_counts(array_fill('72000000-0000-4000-8000-000000000001'::uuid, array[21])); raise exception 'Oversized batch accepted'; exception when sqlstate '22023' then null; end;
  begin perform * from public.post_reply_counts(array[null::uuid]); raise exception 'Null ID accepted'; exception when sqlstate '22023' then null; end;
  begin perform * from public.post_reply_counts(null); raise exception 'Null array accepted'; exception when sqlstate '22023' then null; end;
  begin insert into public.replies(user_id, post_id, content, idempotency_key) values ('71000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000001', 'Forbidden', gen_random_uuid()); raise exception 'Cross-user insert allowed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000001', true),
  set_config('request.jwt.claims', '{"sub":"71000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$ begin
  if (select count(*) from public.notifications where type = 'reply' and actor_id = '71000000-0000-4000-8000-000000000002') <> 1 then raise exception 'Expected one notification'; end if;
  if exists (select 1 from public.notifications n where n.type = 'reply' and n.actor_id = '71000000-0000-4000-8000-000000000002' and (n.recipient_id <> '71000000-0000-4000-8000-000000000001' or n.post_id <> '72000000-0000-4000-8000-000000000001' or n.reply_id is null)) then raise exception 'Reply notification target incorrect'; end if;
  delete from public.replies where user_id = '71000000-0000-4000-8000-000000000002';
  if not exists (select 1 from public.post_reply_counts(array['72000000-0000-4000-8000-000000000001'::uuid]) where reply_count = 1) then raise exception 'Cross-user delete succeeded'; end if;
end $$;
select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000002', true),
  set_config('request.jwt.claims', '{"sub":"71000000-0000-4000-8000-000000000002","role":"authenticated"}', true);
delete from public.replies where user_id = '71000000-0000-4000-8000-000000000002';
do $$ begin if not exists (select 1 from public.post_reply_counts(array['72000000-0000-4000-8000-000000000001'::uuid]) where reply_count = 0) then raise exception 'Deletion count incorrect'; end if; end $$;
reset role;
do $$ begin if exists (select 1 from public.notifications where type = 'reply' and actor_id = '71000000-0000-4000-8000-000000000002') then raise exception 'Reply notification not removed'; end if; end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000001', true),
  set_config('request.jwt.claims', '{"sub":"71000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
insert into public.replies(user_id, post_id, content, idempotency_key) values
  ('71000000-0000-4000-8000-000000000001', '72000000-0000-4000-8000-000000000001', 'Own reply', '74000000-0000-4000-8000-000000000001');
do $$ begin
  if exists (select 1 from public.notifications where type = 'reply' and actor_id = '71000000-0000-4000-8000-000000000001') then raise exception 'Own reply produced a self-notification'; end if;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '71000000-0000-4000-8000-000000000003', true),
  set_config('request.jwt.claims', '{"sub":"71000000-0000-4000-8000-000000000003","role":"authenticated"}', true);
do $$ begin if exists (select 1 from public.post_reply_counts(array['72000000-0000-4000-8000-000000000001'::uuid])) then raise exception 'Non-onboarded caller saw a count'; end if; end $$;
reset role;
set local role anon;
do $$ begin begin perform * from public.post_reply_counts(array['72000000-0000-4000-8000-000000000001'::uuid]); raise exception 'Anonymous execution allowed'; exception when insufficient_privilege then null; end; end $$;
reset role;
select 'Reply checks passed; transaction will roll back' as result;
rollback;

-- Run only against an isolated disposable Supabase database after migration.
-- The surrounding transaction is rolled back; pgTAP must already be available.
begin;
-- Fail clearly if pgTAP is unavailable or the test role cannot resolve its API.
-- No grants are changed, even temporarily.
do $$
declare tap_schema text; function_name text;
begin
  select n.nspname into tap_schema from pg_catalog.pg_extension e
    join pg_catalog.pg_namespace n on n.oid = e.extnamespace where e.extname = 'pgtap';
  if tap_schema is null or not pg_catalog.has_schema_privilege('authenticated', tap_schema, 'USAGE') then
    raise exception 'pgTAP schema missing or inaccessible to authenticated';
  end if;
  foreach function_name in array array['ok','is','throws_ok','lives_ok','finish'] loop
    if not exists (select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
        where n.nspname = tap_schema and p.proname = function_name)
      or exists (select 1 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
        where n.nspname = tap_schema and p.proname = function_name
          and not pg_catalog.has_function_privilege('authenticated', p.oid, 'EXECUTE')) then
      raise exception 'pgTAP function % missing or not executable by authenticated', function_name;
    end if;
  end loop;
  perform pg_catalog.set_config('search_path', pg_catalog.quote_ident(tap_schema) || ',pg_catalog,public', true);
end $$;
select plan(52);

insert into auth.users(id, email, email_confirmed_at, is_anonymous) values
 ('10000000-0000-0000-0000-000000000001', 'phase5-a@example.invalid', now(), false),
 ('10000000-0000-0000-0000-000000000002', 'phase5-b@example.invalid', now(), false),
 ('10000000-0000-0000-0000-000000000003', 'phase5-unverified@example.invalid', null, false),
 ('10000000-0000-0000-0000-000000000004', 'phase5-pending@example.invalid', now(), false);

select ok((select bool_and(relrowsecurity) from pg_catalog.pg_class where oid in
 ('public.profiles'::regclass, 'public.posts'::regclass, 'public.likes'::regclass,
  'public.follows'::regclass, 'public.replies'::regclass, 'public.notifications'::regclass)), 'RLS enabled on all six tables');
select ok(not has_table_privilege('anon', 'public.posts', 'SELECT'), 'anonymous cannot select posts');
select ok(not has_function_privilege('anon', 'public.complete_onboarding(text,text)', 'EXECUTE'), 'anonymous cannot onboard');
select ok(not has_column_privilege('authenticated', 'public.posts', 'image_public_id', 'INSERT'), 'clients cannot insert media ID');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'avatar_public_id', 'UPDATE'), 'clients cannot update avatar ID');
select ok(not has_column_privilege('authenticated', 'public.notifications', 'recipient_id', 'UPDATE'), 'recipient is immutable');
select ok(not has_function_privilege('authenticated', 'private.notify_like()', 'EXECUTE'), 'trigger function is not callable');
select ok((select pg_catalog.pg_get_userbyid(proowner) = 'postgres' and prosecdef and proconfig @> array['search_path=""'] from pg_catalog.pg_proc where oid = 'private.is_onboarded()'::regprocedure), 'onboarding helper is owned by postgres with fixed search path');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000003', true);
select throws_ok($$select public.complete_onboarding('unverified', 'Unverified')$$, '42501', 'Verified email required', 'unverified email cannot onboard');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
select throws_ok($$insert into public.posts(user_id,content) values ('10000000-0000-0000-0000-000000000004','test')$$, '42501', null, 'incomplete user cannot create post');

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select lives_ok($$select public.complete_onboarding('phase5_a', 'User A')$$, 'verified user can onboard');
select throws_ok($$select public.complete_onboarding('phase5_again', 'User A')$$, '23505', null, 'onboarding is one-time');
select throws_ok($$insert into public.posts(user_id,content) values ('10000000-0000-0000-0000-000000000002','spoof')$$, '42501', null, 'cannot create as another user');
select throws_ok($$insert into public.posts(user_id,content) values ('10000000-0000-0000-0000-000000000001', U&'\00A0\2003')$$, '23514', null, 'Unicode whitespace-only post rejected');
select throws_ok($$insert into public.posts(user_id,content) values ('10000000-0000-0000-0000-000000000001', repeat('a',281))$$, '23514', null, 'oversize post rejected');
select lives_ok($$insert into public.posts(user_id,content) values ('10000000-0000-0000-0000-000000000001', 'A post')$$, 'owner can create post');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000004', true);
select is((select count(*) from public.posts where content = 'A post'), 0::bigint, 'incomplete user cannot read existing post');
select is((select count(*) from public.profiles where username = 'phase5_a'), 0::bigint, 'incomplete user cannot read existing profile');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select lives_ok($$insert into public.likes(user_id,post_id) select '10000000-0000-0000-0000-000000000001',id from public.posts where content = 'A post'$$, 'self-like is allowed');
select is((select count(*) from public.notifications), 0::bigint, 'self-like creates no notification');
select throws_ok($$update public.posts set content = 'edited'$$, '42501', null, 'post editing denied');
select throws_ok($$insert into public.posts(user_id,content,image_url,image_public_id) values ('10000000-0000-0000-0000-000000000001','', 'https://example.invalid', 'foreign')$$, '42501', null, 'direct media metadata denied');

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
select lives_ok($$select public.complete_onboarding('phase5_b', 'User B')$$, 'second user can onboard');
select lives_ok($$update public.profiles set display_name = 'Tampered' where username = 'phase5_a'$$, 'cross-user profile update is filtered');
select is((select display_name from public.profiles where username = 'phase5_a'), 'User A'::text, 'cross-user profile remains unchanged');
select throws_ok($$update public.profiles set id = '10000000-0000-0000-0000-000000000001' where username = 'phase5_b'$$, '42501', null, 'profile ID update denied');
select throws_ok($$update public.profiles set created_at = now() where username = 'phase5_b'$$, '42501', null, 'profile timestamp update denied');
select throws_ok($$insert into public.notifications(recipient_id, actor_id, type) values ('10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002','follow')$$, '42501', null, 'client cannot create notification');
select lives_ok($$insert into public.likes(user_id,post_id) select '10000000-0000-0000-0000-000000000002',id from public.posts where content = 'A post'$$, 'other user can like');
select throws_ok($$insert into public.likes(user_id,post_id) select '10000000-0000-0000-0000-000000000002',id from public.posts where content = 'A post'$$, '23505', null, 'duplicate like rejected');
select lives_ok($$insert into public.follows(follower_id,following_id) values ('10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001')$$, 'other user can follow');
select throws_ok($$insert into public.follows(follower_id,following_id) values ('10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000001')$$, '23505', null, 'duplicate follow rejected');
select throws_ok($$insert into public.follows(follower_id,following_id) values ('10000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002')$$, '23514', null, 'self-follow rejected');
select lives_ok($$insert into public.replies(user_id,post_id,content) select '10000000-0000-0000-0000-000000000002',id,'Reply' from public.posts where content = 'A post'$$, 'other user can reply');
select is((select count(*) from public.notifications), 0::bigint, 'actor cannot read recipient notifications');
select lives_ok($$delete from public.posts where content = 'A post'$$, 'other-user delete is filtered by RLS');
select is((select count(*) from public.posts where content = 'A post'), 1::bigint, 'other user did not delete post');

select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select is((select count(*) from public.notifications), 3::bigint, 'recipient sees follow, like and reply notifications');
select is((select count(*) from public.notifications n join public.replies r on r.id = n.reply_id and r.post_id = n.post_id where n.type = 'reply'), 1::bigint, 'reply notification matches its post');
select lives_ok($$update public.notifications set is_read = true$$, 'recipient may mark notifications read');
select throws_ok($$update public.notifications set actor_id = '10000000-0000-0000-0000-000000000001'$$, '42501', null, 'notification actor update denied');
select throws_ok($$delete from public.notifications$$, '42501', null, 'recipient cannot delete notifications');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
select lives_ok($$delete from public.likes where user_id = '10000000-0000-0000-0000-000000000002'$$, 'actor can unlike');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select is((select count(*) from public.notifications), 2::bigint, 'unlike removes notification');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
select lives_ok($$delete from public.follows where follower_id = '10000000-0000-0000-0000-000000000002'$$, 'actor can unfollow');
select set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
select is((select count(*) from public.notifications), 1::bigint, 'unfollow removes notification');
select lives_ok($$insert into public.posts(user_id,content) values ('10000000-0000-0000-0000-000000000001', 'Other post')$$, 'second post created for integrity test');

-- Exercise the composite foreign key as the trusted system role, since
-- clients correctly have no notification INSERT privilege.
reset role;
select throws_ok($$update public.notifications set post_id = (select id from public.posts where content = 'Other post')
  where type = 'reply'$$,
  '23503', null, 'mismatched reply and post rejected');
set local role authenticated;
select lives_ok($$delete from public.posts where content = 'A post'$$, 'author can delete post');
select is((select count(*) from public.notifications), 0::bigint, 'post deletion cascades reply notification');
select is((select count(*) from public.replies where content = 'Reply'), 0::bigint, 'post deletion cascades replies');
select is((select count(*) from public.likes), 0::bigint, 'post deletion cascades remaining likes');

select coalesce(
    string_agg(result, E'\n'),
    'All tests passed'
) as test_summary
from finish() as result;
rollback;

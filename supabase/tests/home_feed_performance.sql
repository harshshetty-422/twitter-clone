-- Run in full, once, only in twitter-clone-test SQL Editor. Never run on production.
-- If any statement fails, ensure the transaction is rolled back before continuing.
begin;
set local statement_timeout = '30s';
do $$ begin
  if current_user <> 'postgres' then raise exception 'Run as postgres on the isolated test project'; end if;
  if exists (select 1 from auth.users where id in (select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,22) i) or email in (select 'feed-perf-'||i||'@example.invalid' from generate_series(1,22) i))
  or exists (select 1 from public.profiles where id in (select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,22) i) or username in (select 'feed_perf_'||i from generate_series(1,22) i))
  or exists (select 1 from public.posts where id in (select ('55000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,2000) i) or idempotency_key in (select ('66000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,2000) i))
  or exists (select 1 from public.follows where follower_id in (select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,22) i) or following_id in (select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,22) i)) then
    raise exception 'Performance fixture collision; no fixtures inserted';
  end if;
end $$;

insert into auth.users(id,email,email_confirmed_at,is_anonymous)
select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid, 'feed-perf-'||i||'@example.invalid', now(), false from generate_series(1,22) i;
insert into public.profiles(id,username,display_name)
select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid, 'feed_perf_'||i, 'Performance fixture '||i from generate_series(1,22) i;
-- 1 and 2 are viewers; authors 3 through 22 each contribute 100 interleaved posts.
insert into public.posts(id,user_id,content,created_at,idempotency_key)
select ('55000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,
 ('44000000-0000-0000-0000-'||lpad((3+(i-1)%20)::text,12,'0'))::uuid,
 'performance fixture '||i, '2026-01-01 00:00:00+00'::timestamptz + i * interval '1 second',
 ('66000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,2000) i;
-- Sparse viewer follows one author; dense viewer follows fifteen of twenty.
insert into public.follows(follower_id,following_id)
select '44000000-0000-0000-0000-000000000001'::uuid, '44000000-0000-0000-0000-000000000003'::uuid
union all select '44000000-0000-0000-0000-000000000002'::uuid, ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(3,17) i;
analyze public.posts;
analyze public.follows;
analyze public.profiles;

-- The caller can write plans only to this transaction-local temporary table.
create temporary table feed_perf_results (scenario text primary key, plan json) on commit drop;
grant insert on pg_temp.feed_perf_results to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','44000000-0000-0000-0000-000000000001',true), set_config('request.jwt.claims','{"sub":"44000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
do $$ begin if auth.uid() is distinct from '44000000-0000-0000-0000-000000000001'::uuid then raise exception 'Sparse caller identity mismatch'; end if; end $$;
-- Save the twentieth item exactly, without timestamp conversion through JavaScript.
select set_config('feed_perf.cursor_time',created_at::text,true), set_config('feed_perf.cursor_id',id::text,true) from public.home_feed(null,null) offset 19 limit 1;
do $$ begin if nullif(current_setting('feed_perf.cursor_id',true),'') is null then raise exception 'Sparse cursor missing'; end if; end $$;
-- Sparse: RPC initial page.
do $$ declare p json; begin execute 'explain (analyze, buffers, format json) select * from public.home_feed(null,null)' into p; insert into pg_temp.feed_perf_results values ('sparse_rpc_initial',p); end $$;
-- Sparse: equivalent initial SELECT under the same role and RLS.
do $capture$ declare plan json; begin execute $query$explain (analyze, buffers, format json) select p.id,p.content,p.created_at,a.id,a.username,a.display_name,a.avatar_url
from public.posts p join public.profiles a on a.id=p.user_id
where (p.user_id=(select auth.uid()) or exists (select 1 from public.follows f where f.follower_id=(select auth.uid()) and f.following_id=p.user_id))
order by p.created_at desc,p.id desc limit 21$query$ into plan; insert into pg_temp.feed_perf_results values ('sparse_select_initial',plan); end $capture$;
-- Sparse: RPC next page.
do $$ declare p json; begin execute $query$explain (analyze, buffers, format json) select * from public.home_feed(current_setting('feed_perf.cursor_time')::timestamptz,current_setting('feed_perf.cursor_id')::uuid)$query$ into p; insert into pg_temp.feed_perf_results values ('sparse_rpc_cursor',p); end $$;
-- Sparse: equivalent next-page SELECT.
do $capture$ declare plan json; begin execute $query$explain (analyze, buffers, format json) select p.id,p.content,p.created_at,a.id,a.username,a.display_name,a.avatar_url
from public.posts p join public.profiles a on a.id=p.user_id
where (p.user_id=(select auth.uid()) or exists (select 1 from public.follows f where f.follower_id=(select auth.uid()) and f.following_id=p.user_id))
and (p.created_at,p.id)<(current_setting('feed_perf.cursor_time')::timestamptz,current_setting('feed_perf.cursor_id')::uuid)
order by p.created_at desc,p.id desc limit 21$query$ into plan; insert into pg_temp.feed_perf_results values ('sparse_select_cursor',plan); end $capture$;

reset role;
select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','{}',true),set_config('feed_perf.cursor_id','',true),set_config('feed_perf.cursor_time','',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','44000000-0000-0000-0000-000000000002',true), set_config('request.jwt.claims','{"sub":"44000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
do $$ begin if auth.uid() is distinct from '44000000-0000-0000-0000-000000000002'::uuid then raise exception 'Dense caller identity mismatch'; end if; end $$;
select set_config('feed_perf.cursor_time',created_at::text,true), set_config('feed_perf.cursor_id',id::text,true) from public.home_feed(null,null) offset 19 limit 1;
do $$ begin if nullif(current_setting('feed_perf.cursor_id',true),'') is null then raise exception 'Dense cursor missing'; end if; end $$;
-- Dense: RPC initial page.
do $$ declare p json; begin execute 'explain (analyze, buffers, format json) select * from public.home_feed(null,null)' into p; insert into pg_temp.feed_perf_results values ('dense_rpc_initial',p); end $$;
-- Dense: equivalent initial SELECT.
do $capture$ declare plan json; begin execute $query$explain (analyze, buffers, format json) select p.id,p.content,p.created_at,a.id,a.username,a.display_name,a.avatar_url
from public.posts p join public.profiles a on a.id=p.user_id
where (p.user_id=(select auth.uid()) or exists (select 1 from public.follows f where f.follower_id=(select auth.uid()) and f.following_id=p.user_id))
order by p.created_at desc,p.id desc limit 21$query$ into plan; insert into pg_temp.feed_perf_results values ('dense_select_initial',plan); end $capture$;
-- Dense: RPC next page.
do $$ declare p json; begin execute $query$explain (analyze, buffers, format json) select * from public.home_feed(current_setting('feed_perf.cursor_time')::timestamptz,current_setting('feed_perf.cursor_id')::uuid)$query$ into p; insert into pg_temp.feed_perf_results values ('dense_rpc_cursor',p); end $$;
-- Dense: equivalent next-page SELECT.
do $capture$ declare plan json; begin execute $query$explain (analyze, buffers, format json) select p.id,p.content,p.created_at,a.id,a.username,a.display_name,a.avatar_url
from public.posts p join public.profiles a on a.id=p.user_id
where (p.user_id=(select auth.uid()) or exists (select 1 from public.follows f where f.follower_id=(select auth.uid()) and f.following_id=p.user_id))
and (p.created_at,p.id)<(current_setting('feed_perf.cursor_time')::timestamptz,current_setting('feed_perf.cursor_id')::uuid)
order by p.created_at desc,p.id desc limit 21$query$ into plan; insert into pg_temp.feed_perf_results values ('dense_select_cursor',plan); end $capture$;
reset role;
select set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claims','{}',true),set_config('feed_perf.cursor_id','',true),set_config('feed_perf.cursor_time','',true);
do $$ begin if (select count(*) from pg_temp.feed_perf_results) <> 8 then raise exception 'Expected eight captured plans'; end if; end $$;
select scenario, plan from pg_temp.feed_perf_results order by scenario;
rollback;

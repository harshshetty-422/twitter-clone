-- Run the entire file as one SQL Editor submission, only on twitter-clone-test.
-- Failure aborts the transaction; confirm rollback and run the separate cleanup query.
begin;

do $$
begin
  if current_user <> 'postgres' then raise exception 'Run as postgres in the isolated test project'; end if;
  if exists (select 1 from auth.users where id in
    ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000004','11000000-0000-0000-0000-000000000005')
    or email in ('feed-a@example.invalid','feed-b@example.invalid','feed-c@example.invalid','feed-d@example.invalid','feed-e@example.invalid'))
    or exists (select 1 from public.profiles where id in
    ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000004','11000000-0000-0000-0000-000000000005')
    or username in ('feed_test_a','feed_test_b','feed_test_c','feed_test_e'))
    or exists (select 1 from public.posts where id in
      (select ('22000000-0000-0000-0000-' || lpad(i::text,12,'0'))::uuid from generate_series(1,46) i)
      or idempotency_key in (select ('33000000-0000-0000-0000-' || lpad(i::text,12,'0'))::uuid from generate_series(1,46) i))
    or exists (select 1 from public.follows where follower_id in
      ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000004','11000000-0000-0000-0000-000000000005')
      or following_id in ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000004','11000000-0000-0000-0000-000000000005')) then
    raise exception 'Fixture collision: stop without changing existing data';
  end if;
  if exists (select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname='home_feed' and p.pronargs <> 2) then
    raise exception 'Unexpected home_feed overload could accept a caller identity';
  end if;
end $$;

insert into auth.users(id,email,email_confirmed_at,is_anonymous) values
 ('11000000-0000-0000-0000-000000000001','feed-a@example.invalid',now(),false),
 ('11000000-0000-0000-0000-000000000002','feed-b@example.invalid',now(),false),
 ('11000000-0000-0000-0000-000000000003','feed-c@example.invalid',now(),false),
 ('11000000-0000-0000-0000-000000000004','feed-d@example.invalid',now(),false),
 ('11000000-0000-0000-0000-000000000005','feed-e@example.invalid',now(),false);
insert into public.profiles(id,username,display_name) values
 ('11000000-0000-0000-0000-000000000001','feed_test_a','Feed A'),
 ('11000000-0000-0000-0000-000000000002','feed_test_b','Feed B'),
 ('11000000-0000-0000-0000-000000000003','feed_test_c','Feed C'),
 ('11000000-0000-0000-0000-000000000005','feed_test_e','Feed E');
insert into public.follows(follower_id,following_id) values
 ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002'),
 ('11000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003');
insert into public.posts(id,user_id,content,created_at,idempotency_key)
select ('22000000-0000-0000-0000-' || lpad(i::text,12,'0'))::uuid,
 case when i <= 23 then '11000000-0000-0000-0000-000000000001'::uuid
      when i <= 45 then '11000000-0000-0000-0000-000000000002'::uuid
      else '11000000-0000-0000-0000-000000000003'::uuid end,
 'feed fixture ' || i,
 '2026-01-01 00:00:00.123456+00'::timestamptz + (i / 10) * interval '1 microsecond',
 ('33000000-0000-0000-0000-' || lpad(i::text,12,'0'))::uuid
from generate_series(1,46) i;

set local role authenticated;
select set_config('request.jwt.claim.sub','11000000-0000-0000-0000-000000000001',true),
       set_config('request.jwt.claims','{"sub":"11000000-0000-0000-0000-000000000001","role":"authenticated"}',true);
do $$
declare
  c_time timestamptz := null; c_id uuid := null; r record;
  previous_time timestamptz := null; previous_id uuid := null;
  seen uuid[] := '{}'; expected uuid[]; page_count int := 0; row_count int;
  first_time timestamptz; second_time timestamptz;
begin
  if auth.uid() <> '11000000-0000-0000-0000-000000000001'::uuid then raise exception 'A: simulated identity mismatch'; end if;
  if (select count(*) from public.home_feed(null,null)) <> 21 then raise exception 'A: first page must return 21 rows'; end if;
  select array_agg(id order by created_at desc,id desc) into expected from public.posts
    where user_id in ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002');
  if cardinality(expected) <> 45 then raise exception 'A: expected fixture set is not 45 posts'; end if;
  loop
    page_count := page_count + 1; row_count := 0;
    for r in select * from public.home_feed(c_time,c_id) loop
      row_count := row_count + 1;
      if row_count > 21 then raise exception 'A: RPC exceeded 21 rows'; end if;
      if row_count = 21 then continue; end if;
      if r.author_id not in ('11000000-0000-0000-0000-000000000001'::uuid,'11000000-0000-0000-0000-000000000002'::uuid) then raise exception 'A: unrelated author appeared'; end if;
      if r.id = any(seen) then raise exception 'A: duplicate post %', r.id; end if;
      if previous_time is not null and (r.created_at,r.id) >= (previous_time,previous_id) then raise exception 'A: timestamp/UUID ordering failed'; end if;
      seen := array_append(seen,r.id); previous_time := r.created_at; previous_id := r.id;
    end loop;
    if row_count <= 20 then exit; end if;
    if page_count >= 10 then raise exception 'A: pagination did not terminate'; end if;
    c_time := previous_time; c_id := previous_id;
  end loop;
  if page_count <> 3 or row_count <> 5 or seen is distinct from expected then raise exception 'A: pagination omitted, duplicated, or reordered eligible posts'; end if;
  if not exists (select 1 from public.home_feed(null,null) where author_id='11000000-0000-0000-0000-000000000002') then
    raise exception 'A: followed posts missing';
  end if;
  if exists (select 1 from public.home_feed(previous_time,previous_id)) then raise exception 'A: page after final item must be empty'; end if;
  select created_at into first_time from public.posts where id='22000000-0000-0000-0000-000000000010';
  select created_at into second_time from public.posts where id='22000000-0000-0000-0000-000000000020';
  if first_time <> '2026-01-01 00:00:00.123457+00'::timestamptz or second_time-first_time <> interval '1 microsecond' then raise exception 'A: sub-millisecond precision lost'; end if;
  if not exists (select 1 from public.home_feed('2026-01-01 00:00:00.123459+00','22000000-0000-0000-0000-000000000030') where id='22000000-0000-0000-0000-000000000020' and created_at=second_time) then raise exception 'A: RPC cursor or return lost microseconds'; end if;
  begin perform * from public.home_feed(now(),null); raise exception 'timestamp-only cursor accepted'; exception when sqlstate '22023' then null; end;
  begin perform * from public.home_feed(null,'22000000-0000-0000-0000-000000000001'); raise exception 'ID-only cursor accepted'; exception when sqlstate '22023' then null; end;
  begin execute 'select * from public.home_feed(null::timestamptz,null::uuid,''11000000-0000-0000-0000-000000000002''::uuid)'; raise exception 'caller argument accepted'; exception when undefined_function then null; end;
end $$;

delete from public.follows where follower_id='11000000-0000-0000-0000-000000000001' and following_id='11000000-0000-0000-0000-000000000002';
do $$ begin
  if (select count(*) from public.follows where follower_id=auth.uid() and following_id='11000000-0000-0000-0000-000000000002') <> 0 then raise exception 'A: unfollow failed'; end if;
  if (select count(*) from public.home_feed(null,null)) <> 21 or exists (select 1 from public.home_feed(null,null) where author_id <> auth.uid()) then raise exception 'A: unfollow feed membership failed'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','',true), set_config('request.jwt.claims','{}',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','11000000-0000-0000-0000-000000000002',true), set_config('request.jwt.claims','{"sub":"11000000-0000-0000-0000-000000000002","role":"authenticated"}',true);
do $$ begin
  if auth.uid() <> '11000000-0000-0000-0000-000000000002'::uuid then raise exception 'B: identity mismatch'; end if;
  if (select count(*) from public.home_feed(null,null)) <> 21 or not exists (select 1 from public.home_feed(null,null) where author_id='11000000-0000-0000-0000-000000000003') or exists (select 1 from public.home_feed(null,null) where author_id='11000000-0000-0000-0000-000000000001') then raise exception 'B: independent feed membership failed'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','',true), set_config('request.jwt.claims','{}',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','11000000-0000-0000-0000-000000000004',true), set_config('request.jwt.claims','{"sub":"11000000-0000-0000-0000-000000000004","role":"authenticated"}',true);
do $$ begin if auth.uid() <> '11000000-0000-0000-0000-000000000004'::uuid or exists (select 1 from public.home_feed(null,null)) then raise exception 'D: non-onboarded access failed'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub','',true), set_config('request.jwt.claims','{}',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','11000000-0000-0000-0000-000000000005',true), set_config('request.jwt.claims','{"sub":"11000000-0000-0000-0000-000000000005","role":"authenticated"}',true);
do $$ begin if auth.uid() <> '11000000-0000-0000-0000-000000000005'::uuid or exists (select 1 from public.home_feed(null,null)) then raise exception 'E: onboarded empty feed failed'; end if; end $$;
reset role;
select set_config('request.jwt.claim.sub','',true), set_config('request.jwt.claims','{}',true);
set local role anon;
do $$ begin
  begin perform * from public.home_feed(null,null); raise exception 'anon: RPC execution unexpectedly allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','',true), set_config('request.jwt.claims','{}',true);
select 'All home feed assertions passed; fixture transaction will roll back' as result;
rollback;

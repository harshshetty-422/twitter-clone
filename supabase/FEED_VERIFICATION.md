# Home feed verification procedure

The user reports all three migrations, security and permissions, and behavioral and pagination assertions passed in `twitter-clone-test`. All eight performance plans returned 21 rows; reported RPC times were 0.817–1.252 ms. All four equivalent SELECT plans used `posts_feed_order`, with no explicit sort or temporary disk usage; sparse queries examined 420 posts for 21 eligible rows. Cleanup returned zero rows in `auth.users` and all six application tables. The user accepts this architecture for MVP without further optimization. These results were not independently executed by the assistant and cover only a small synthetic, simulated-role workload, not production scale, Data API or backend latency.

The user reports main database preflight passed and the feed migration was manually applied; post-migration checks confirmed SECURITY INVOKER, STABLE, empty search path, authenticated execution, anonymous/PUBLIC denial and a valid chronological index. The user confirms live `GET /api/feed` checks passed 16/16, including verified account identity and email, own/followed/unrelated/unfollowed posts, response contract and private no-store headers. Cleanup found zero temporary posts, follow relationships and follow notifications; the original relationship was restored. The user also reports frontend acceptance 34/34 and five final cache checks passed. These live checks were not independently rerun. Backend regression passed 52/52. Phase 6.7 is complete and Step 6.8 Likes is next. Live multi-page HTTP pagination, migration-history reconciliation, production-scale performance testing and two existing frontend lint warnings remain outstanding.

Main database preparation: `supabase/tests/home_feed_main_preflight.sql` is a read-only catalog report. The user reports main preflight passed; it was not independently rerun here. Confirm the main project reference before any future execution and review all reported columns, policies, indexes, grants, helpers and name conflicts manually. A successful report is not a complete security audit or proof of live performance. Do not reapply previous migrations or run `supabase db push`.

Use a disposable isolated Supabase database with both previous migrations and the new migration applied. Never run this procedure against the populated project. Use distinct verified onboarded users A, B and C, plus verified user D without a profile, and an anonymous session. Create disposable posts for A, B and C and have A follow B. Use real JWTs or correctly simulated authenticated roles and `request.jwt.claims`; reset role and claims between cases. Insert fixtures as an administrator only in the disposable database, supplying idempotency keys. Record fixture IDs and roll back or discard the database after testing.

1. As A, assert the result contains A and B posts, excludes C, and has no duplicate IDs. As B and C, assert results follow their own relationships, not A's. Unfollow B as A and assert B posts disappear; restore the fixture if needed.
2. Assert anon cannot execute the function. As D assert no application rows are returned by RLS. Use `has_function_privilege` for actual roles anon and authenticated, including inherited grants. Inspect PUBLIC privileges with `aclexplode` (grantee OID 0), not `has_function_privilege('PUBLIC', ...)`. Inspect `pg_proc.prosecdef` and function configuration. Attempt passing a viewer argument and confirm no such signature exists.
3. Create over 42 eligible posts, including several with identical timestamps and different UUIDs and timestamps differing below milliseconds. Fetch each 21-row result; expose the first 20 and pass the exact timestamp and ID of row 20 as the next cursor. Assert strict descending tuple order, complete traversal without omissions or duplicates, at most 21 rows per call, and preservation of microseconds. Assert either cursor parameter alone raises SQLSTATE 22023. Check empty and final pages.
4. With representative disposable volumes and varied follow density, run `ANALYZE` on posts, follows and profiles. Under an authenticated caller context, inspect `EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM public.home_feed(NULL, NULL)` and repeat for a cursor, sparse and dense follows, and alternative data sizes. PL/pgSQL may hide the inner plan: also run `EXPLAIN (ANALYZE, BUFFERS)` on the function's SELECT with equivalent literal cursor values and the same role/claims. Record timings, rows examined, buffer use, sorting and index choices. PostgreSQL may reasonably choose another plan; index selection is not guaranteed. Avoid `EXPLAIN ANALYZE` on production.

The RPC permits direct authenticated invocation and enforces RLS; API onboarding additionally checks verified email. Test actual PostgREST access and the project's verified-email configuration separately. Never reapply the existing migrations to the live project or use `supabase db push` while migration history is unreconciled.

## SQL Editor preparation and execution order

Confirm the dashboard project reference is the isolated `twitter-clone-test` before every operation. Preflight `current_user = 'postgres'`, the existence of `auth.uid()`, `anon` and `authenticated`, and absence of the six application tables. Verify `has_schema_privilege('authenticated','public','USAGE')`, Data API exposure of `public`, and inspect Auth schema compatibility. The migrations do not grant public schema usage. Stop on unexpected results; do not blindly retry partially applied SQL.

Apply each complete migration separately, in order: `20261208000000_phase5_initial_schema.sql`, `20261209000000_posts_idempotency.sql`, then after baseline checks `20261210000000_home_feed.sql`. Each migration contains its own transaction. Manual SQL Editor runs do not register CLI migration history.

### Baseline verification, before the feed migration

Inspect the six tables, `relrowsecurity`, policies, indexes and grants. The first migration enables RLS, grants authenticated SELECT and narrow column writes, and revokes anonymous table access; the second adds the post idempotency insert grant. Run `supabase/tests/phase5_security.sql` as one submission only if pgTAP already exists and is accessible to `authenticated`, and its fixed IDs are unused. Inspect all 70 results and `finish()`; it uses a transaction and rolls fixtures back. Do not install extensions. If prerequisites fail, record the baseline suite as unexecuted and stop for investigation.

### Feed metadata verification

After the feed migration, run this as `postgres`. Expected results: index exists, `prosecdef` false, empty search path in configuration, anon false, authenticated true, and public_revoked true. Inspect the result type and index definition as well.

```sql
select to_regclass('public.posts_feed_order') is not null as index_exists;
select prosecdef, proconfig, pg_get_function_result(oid) from pg_proc
where oid = 'public.home_feed(timestamptz,uuid)'::regprocedure;
select has_function_privilege('anon','public.home_feed(timestamptz,uuid)','EXECUTE') as anon_execute,
       has_function_privilege('authenticated','public.home_feed(timestamptz,uuid)','EXECUTE') as authenticated_execute;
select not exists (select 1 from pg_proc p,
 lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
 where p.oid = 'public.home_feed(timestamptz,uuid)'::regprocedure
 and a.grantee = 0 and a.privilege_type = 'EXECUTE') as public_revoked;
select pg_get_indexdef('public.posts_feed_order'::regclass);
```

### Disposable fixtures and assertions

The prepared executable test is `supabase/tests/home_feed_verification.sql`. Run the entire file as one SQL Editor submission in the isolated project only. It uses no extensions, raises an exception on an assertion failure, and ends with `ROLLBACK`; its success message precedes that rollback. Confirm cleanup with the separate read-only query below. It has not been executed by the assistant.

```sql
select
 (select count(*) from auth.users where id in ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000004','11000000-0000-0000-0000-000000000005')) as auth_users,
 (select count(*) from public.profiles where id in ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000004','11000000-0000-0000-0000-000000000005')) as profiles,
 (select count(*) from public.posts where id in (select ('22000000-0000-0000-0000-' || lpad(i::text,12,'0'))::uuid from generate_series(1,46) i)) as posts,
 (select count(*) from public.follows where follower_id in ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000004','11000000-0000-0000-0000-000000000005') or following_id in ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000004','11000000-0000-0000-0000-000000000005')) as follows,
 (select count(*) from public.notifications where actor_id in ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000004','11000000-0000-0000-0000-000000000005') or recipient_id in ('11000000-0000-0000-0000-000000000001','11000000-0000-0000-0000-000000000002','11000000-0000-0000-0000-000000000003','11000000-0000-0000-0000-000000000004','11000000-0000-0000-0000-000000000005')) as notifications;
-- All counts should be zero, provided preflight found no collisions.
```

Submit fixture setup, role simulations, assertions and `ROLLBACK` as one transaction in one SQL Editor execution. Confirm fixed fixture IDs and usernames are unused first. The existing `phase5_security.sql` shows compatible `auth.users` fixture columns and `set local role authenticated` with `set_config('request.jwt.claim.sub', ..., true)`; set `request.jwt.claims` consistently too. Create four distinct fixed UUID Auth users A–D with verified emails, onboard A–C, and leave D without a profile. As owner create A/B/C posts with unique idempotency keys and a follow A→B. For pagination create at least 45 A/B posts with controlled identical timestamps, differing UUIDs and microsecond differences. Use isolated, recognizable fixture IDs. Test A, B, C, D and anon in turn; reset role and claims between cases.

Under A, assert exact eligible IDs equal the union of A and B, exclude C, and traverse pages using row 20's unmodified timestamp and ID until no cursor remains. Assert each call returns at most 21, strict descending tuple order, all expected IDs exactly once and both cursor halves alone raise SQLSTATE 22023. Delete A→B as A, assert B disappears, and verify B sees its own posts rather than A's feed. D must see no rows; anon must receive permission denial. Use `DO` blocks that `raise exception` on failed assertions, or pgTAP if already available. A SQL Editor success message alone is not evidence that assertions were actually performed. End the same submission with `ROLLBACK`, then check the exact fixture IDs, usernames and relationship are absent. If an error interrupts the submission, confirm rollback before any further work. Do not issue broad cleanup deletes.

The performance procedure below was executed by the user with the results stated above. Role simulation does not verify actual JWT/PostgREST behavior.

### Prepared performance script

`supabase/tests/home_feed_performance.sql` is a single rollback-only SQL Editor submission: 22 synthetic users and profiles, 2,000 posts, and 16 follows (one sparse and fifteen dense). The user reports the revised script captured all eight labeled plans. A 30-second per-statement timeout applies. Confirm the isolated project reference and run the whole file; never select individual statements. A failed statement aborts the transaction: confirm rollback and check cleanup. `ANALYZE` and query execution consume resources and may affect database statistics or caches even though fixture rows are rolled back. The assistant has not independently run this test.

Separate read-only cleanup query, as an administrator in the test project; all counts should be zero if preflight had no collision:

```sql
select
 (select count(*) from auth.users where id in (select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,22) i)) as auth_users,
 (select count(*) from public.profiles where id in (select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,22) i)) as profiles,
 (select count(*) from public.posts where id in (select ('55000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,2000) i)) as posts,
 (select count(*) from public.follows where follower_id in (select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,22) i) or following_id in (select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,22) i)) as follows,
 (select count(*) from public.notifications where actor_id in (select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,22) i) or recipient_id in (select ('44000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid from generate_series(1,22) i)) as notifications;
```

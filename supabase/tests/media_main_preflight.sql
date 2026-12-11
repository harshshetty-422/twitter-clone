-- Read-only report only. Do not apply a migration from this script.
select current_database(), current_user;
select to_regclass('public.profiles') as profiles, to_regclass('public.posts') as posts,
       to_regclass('private.media_assets') as existing_media_assets;
select rolname, rolcanlogin, rolsuper, rolcreaterole, rolcreatedb, rolbypassrls
from pg_catalog.pg_roles where rolname = 'media_backend';
select extname, extversion from pg_catalog.pg_extension order by extname;
select n.nspname, c.relname, c.relrowsecurity
from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('profiles','posts','likes','replies','notifications');
-- Separately reconcile migration history, inspect effective role permissions,
-- and verify pg_net and existing media data before any deployment decision.

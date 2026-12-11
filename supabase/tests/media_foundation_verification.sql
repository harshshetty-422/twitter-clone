-- Isolated disposable Supabase database only. Run after review and migration.
-- This transaction rolls back fixture changes; do not run on populated projects.
begin;
do $$ begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'media_backend') then raise exception 'Missing role'; end if;
  if pg_catalog.has_table_privilege('media_backend','private.media_assets','SELECT') or
     pg_catalog.has_table_privilege('media_backend','private.media_assets','INSERT') or
     pg_catalog.has_table_privilege('media_backend','private.media_assets','UPDATE') or
     pg_catalog.has_table_privilege('media_backend','private.media_assets','DELETE') or
     pg_catalog.has_function_privilege('authenticated','private.media_complete(uuid,uuid,text,integer,integer)','EXECUTE') or
     pg_catalog.has_function_privilege('authenticated','private.media_claim(uuid)','EXECUTE') or
     pg_catalog.has_function_privilege('authenticated','private.media_finish(uuid,uuid,boolean,text)','EXECUTE') or
     pg_catalog.has_function_privilege('authenticated','private.media_attach_post(uuid,uuid,text)','EXECUTE') then
    raise exception 'Media privilege boundary failed';
  end if;
  if not pg_catalog.has_function_privilege('media_backend','private.media_claim(uuid)','EXECUTE') then raise exception 'Missing backend grant'; end if;
end $$;
rollback;

-- Still required before enabling: two-session attach/claim races; duplicate
-- intent requests and conflicting checksums; stale claim tokens and lease expiry;
-- direct authenticated and cascade deletions including likes/replies/notifications;
-- forged completion and cross-account attachment with real JWT claims; failed
-- queue insert rollback; uncertain upload late completion and repeated not-found.
-- Run these only against an identified disposable instance with explicit fixtures.

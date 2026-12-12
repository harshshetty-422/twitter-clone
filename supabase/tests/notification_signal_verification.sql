-- Run only in an isolated database after applying the migration. Read-only,
-- rollback-safe metadata checks; committed delivery needs two live sessions.
begin;
do $$
begin
  if not exists (select 1 from pg_catalog.pg_trigger t join pg_catalog.pg_class c on c.oid=t.tgrelid join pg_catalog.pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='notifications' and t.tgname='notifications_change_signal' and not t.tgisinternal and t.tgenabled <> 'D') then
    raise exception 'Notification signal trigger missing or disabled';
  end if;
  if has_function_privilege('anon', 'private.signal_notification_change()', 'EXECUTE') or has_function_privilege('authenticated', 'private.signal_notification_change()', 'EXECUTE') then
    raise exception 'Notification signal function exposed';
  end if;
end $$;
rollback;

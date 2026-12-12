-- Signals are hints only; notification rows remain the source of truth.
begin;

create function private.signal_notification_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.is_read is not distinct from old.is_read then
    return new;
  end if;
  perform pg_catalog.pg_notify('notification_changes',
    (case when tg_op = 'DELETE' then old.recipient_id else new.recipient_id end)::text);
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;

revoke all on function private.signal_notification_change() from public, anon, authenticated;
create trigger notifications_change_signal
after insert or delete or update of is_read on public.notifications
for each row execute function private.signal_notification_change();

commit;

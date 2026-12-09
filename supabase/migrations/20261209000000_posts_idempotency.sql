-- Add caller-scoped idempotency keys for post creation.
-- The NOT VALID check preserves existing rows while enforcing keys on new writes.
begin;

alter table public.posts
  add column idempotency_key uuid;

alter table public.posts
  add constraint posts_idempotency_key_required
  check (idempotency_key is not null) not valid;

create unique index posts_user_id_idempotency_key_key
  on public.posts (user_id, idempotency_key);

-- user_id and content already have INSERT grants. No update grant is added.
grant insert (idempotency_key) on table public.posts to authenticated;

commit;

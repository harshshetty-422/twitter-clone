-- Draft media foundation. Provision media_backend separately, without a password
-- in migration history. Do not enable until isolated security tests pass.
begin;
do $$ begin
  if current_user <> 'postgres' then raise exception 'Requires table owner'; end if;
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'media_backend') then
    raise exception 'Provision the restricted media_backend role separately before migration';
  end if;
end $$;

create table private.media_assets (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null,
  purpose text not null check (purpose in ('avatar','post')),
  public_id text not null unique check (length(public_id) between 1 and 255),
  state text not null check (state in ('uploading','upload_uncertain','ready','attached','cleanup_pending','deleting','deleted')),
  delivery_url text, width integer, height integer,
  attachment_id uuid, created_at timestamptz not null default now(), ready_at timestamptz,
  check ((state = 'attached') = (attachment_id is not null)),
  check (width is null or width between 1 and 4096),
  check (height is null or height between 1 and 4096),
  check (width is null or height is null or width::bigint * height <= 16000000),
  check (state not in ('ready','attached') or (delivery_url is not null and width is not null and height is not null))
);
create unique index media_attachment_unique on private.media_assets(purpose, attachment_id) where attachment_id is not null;
create table private.media_upload_operations (
  owner_id uuid not null, purpose text not null check (purpose in ('avatar','post')),
  operation_key uuid not null, checksum text not null check (checksum ~ '^[0-9a-f]{64}$'),
  asset_id uuid not null unique references private.media_assets(id),
  lease_token uuid not null, lease_until timestamptz not null,
  primary key (owner_id, purpose, operation_key)
);
create table private.media_cleanup_jobs (
  asset_id uuid primary key references private.media_assets(id),
  next_attempt timestamptz not null default now(), attempts integer not null default 0 check (attempts >= 0),
  lease_token uuid, lease_until timestamptz, failure_category text,
  uncertain boolean not null default false,
  check ((lease_token is null) = (lease_until is null)),
  check (failure_category is null or failure_category in ('provider','timeout','unknown'))
);
create table private.media_avatar_operations (
  owner_id uuid not null, operation_key uuid not null, asset_id uuid,
  primary key(owner_id, operation_key)
);
revoke all on private.media_assets, private.media_upload_operations, private.media_cleanup_jobs, private.media_avatar_operations from public, anon, authenticated, media_backend;

create function private.media_intent(p_owner uuid, p_purpose text, p_key uuid, p_checksum text, p_public_id text, p_token uuid)
returns table(asset_id uuid, state text) language plpgsql security definer set search_path = '' as $$
declare existing private.media_upload_operations%rowtype; new_id uuid;
begin
  if p_owner is null or p_key is null or p_token is null or p_purpose is null or p_purpose not in ('avatar','post') or p_checksum is null or p_checksum !~ '^[0-9a-f]{64}$' or p_public_id is null or p_public_id !~ ('^twitter-clone/(development|production)/' || p_purpose || '/' || p_owner::text || '/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$') or not exists (select 1 from public.profiles where id = p_owner) then raise exception 'Invalid intent' using errcode = '22023'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_owner::text || ':' || p_purpose || ':' || p_key::text, 0));
  select * into existing from private.media_upload_operations where owner_id = p_owner and purpose = p_purpose and operation_key = p_key;
  if found then
    if existing.checksum <> p_checksum then raise exception 'Idempotency conflict' using errcode = '23505'; end if;
    return query select a.id, a.state from private.media_assets a where a.id = existing.asset_id; return;
  end if;
  insert into private.media_assets(owner_id,purpose,public_id,state) values(p_owner,p_purpose,p_public_id,'uploading') returning id into new_id;
  insert into private.media_upload_operations values(p_owner,p_purpose,p_key,p_checksum,new_id,p_token,now() + interval '2 minutes');
  return query select new_id, 'uploading'::text;
end $$;

create function private.media_complete(p_asset uuid, p_token uuid, p_url text, p_width integer, p_height integer)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if p_asset is null or p_token is null or p_url is null or p_url !~ '^https://res[.]cloudinary[.]com/' or p_width is null or p_height is null or p_width not between 1 and 4096 or p_height not between 1 and 4096 or p_width::bigint * p_height > 16000000 then raise exception 'Invalid result' using errcode = '22023'; end if;
  perform 1 from private.media_assets where id = p_asset for update;
  if not exists (select 1 from private.media_upload_operations where asset_id = p_asset and lease_token = p_token) then raise exception 'Invalid upload lease' using errcode = '42501'; end if;
  update private.media_assets a set state = 'ready', delivery_url = p_url, width = p_width, height = p_height, ready_at = now()
  where a.id = p_asset and a.state = 'uploading' and exists (select 1 from private.media_upload_operations o where o.asset_id = a.id and o.lease_token = p_token and o.lease_until > now());
  if found then return true; end if;
  -- Late completion must remain an uncertain tombstone and be reconciled.
  update private.media_assets set state = 'upload_uncertain' where id = p_asset and state = 'uploading';
  insert into private.media_cleanup_jobs(asset_id,uncertain) select id,true from private.media_assets where id = p_asset and state = 'upload_uncertain' on conflict (asset_id) do update set uncertain = true, next_attempt = now();
  return false;
end $$;

create function private.media_queue(p_asset uuid, p_uncertain boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update private.media_assets set state = case when p_uncertain then 'upload_uncertain' else 'cleanup_pending' end, attachment_id = null
  where id = p_asset and state in ('uploading','ready','attached');
  if found then insert into private.media_cleanup_jobs(asset_id, uncertain) values(p_asset,p_uncertain) on conflict (asset_id) do nothing; end if;
end $$;

create function private.media_deleted_resource() returns trigger language plpgsql security definer set search_path = '' as $$
declare asset uuid;
begin
  for asset in select id from private.media_assets where attachment_id = old.id and purpose = case when tg_table_name = 'posts' then 'post' else 'avatar' end and state = 'attached' for update loop
    perform private.media_queue(asset, false);
  end loop;
  return old;
end $$;
create trigger media_post_delete before delete on public.posts for each row execute function private.media_deleted_resource();
create trigger media_profile_delete before delete on public.profiles for each row execute function private.media_deleted_resource();

-- These primitives intentionally have no authenticated EXECUTE grant yet.
-- Future exposed RPCs must call them within their own idempotent transaction.
create function private.media_attach_post(p_asset uuid, p_post uuid, p_alt text) returns void
language plpgsql security definer set search_path = '' as $$
declare a private.media_assets%rowtype; caller uuid := auth.uid();
begin
  if caller is null or (p_alt is not null and (length(p_alt) > 500 or not private.has_text(p_alt))) then raise exception 'Invalid attachment' using errcode = '22023'; end if;
  perform 1 from public.posts where id = p_post and user_id = caller and image_public_id is null for update;
  if not found then raise exception 'Post unavailable' using errcode = '42501'; end if;
  select * into a from private.media_assets where id = p_asset for update;
  if not found or a.owner_id <> caller or a.purpose <> 'post' or a.state <> 'ready' then raise exception 'Media unavailable' using errcode = '42501'; end if;
  update public.posts set image_url = a.delivery_url, image_public_id = a.public_id, image_alt_text = p_alt where id = p_post;
  update private.media_assets set state = 'attached', attachment_id = p_post where id = p_asset;
end $$;

create function private.media_replace_avatar(p_asset uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a private.media_assets%rowtype; previous uuid; caller uuid := auth.uid();
begin
  if caller is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = caller for update;
  if not found then raise exception 'Profile unavailable' using errcode = '42501'; end if;
  if p_asset is not null then
    select * into a from private.media_assets where id = p_asset for update;
    if not found or a.owner_id <> caller or a.purpose <> 'avatar' or a.state <> 'ready' then raise exception 'Media unavailable' using errcode = '42501'; end if;
  end if;
  select id into previous from private.media_assets where purpose = 'avatar' and attachment_id = caller and state = 'attached' for update;
  update public.profiles set avatar_url = case when p_asset is null then null else a.delivery_url end, avatar_public_id = case when p_asset is null then null else a.public_id end where id = caller;
  if previous is not null then perform private.media_queue(previous, false); end if;
  if p_asset is not null then update private.media_assets set state = 'attached', attachment_id = caller where id = p_asset; end if;
end $$;

-- Each caller-facing transaction derives identity from the verified JWT.
create function public.create_media_post(p_key uuid, p_content text, p_asset uuid, p_alt text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid(); existing public.posts%rowtype; a private.media_assets%rowtype; new_id uuid;
begin
  if caller is null or p_key is null or p_content is null or length(p_content) > 280 or p_asset is null or
     (p_alt is not null and (length(p_alt) > 500 or not private.has_text(p_alt))) or
     not exists (select 1 from auth.users u where u.id = caller and u.email is not null and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)) or
     not exists (select 1 from public.profiles where id = caller) then raise exception 'Invalid request' using errcode = '42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(caller::text || ':' || p_key::text, 0));
  select * into existing from public.posts where user_id = caller and idempotency_key = p_key;
  if found then
    if existing.content is distinct from p_content or existing.image_alt_text is distinct from p_alt or not exists (select 1 from private.media_assets where id = p_asset and purpose = 'post' and attachment_id = existing.id and state = 'attached') then raise exception 'Idempotency conflict' using errcode = '23505'; end if;
    return existing.id;
  end if;
  select * into a from private.media_assets where id = p_asset for update;
  if not found or a.owner_id <> caller or a.purpose <> 'post' or a.state <> 'ready' then raise exception 'Media unavailable' using errcode = '42501'; end if;
  insert into public.posts(user_id, content, idempotency_key, image_url, image_public_id, image_alt_text)
    values(caller, p_content, p_key, a.delivery_url, a.public_id, p_alt) returning id into new_id;
  update private.media_assets set state = 'attached', attachment_id = new_id where id = a.id;
  return new_id;
end $$;

create function public.set_media_avatar(p_key uuid, p_asset uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid(); prior private.media_avatar_operations%rowtype;
begin
  if caller is null or p_key is null or not exists (select 1 from auth.users u where u.id = caller and u.email is not null and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)) then raise exception 'Invalid request' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = caller for update;
  if not found then raise exception 'Profile unavailable' using errcode = '42501'; end if;
  select * into prior from private.media_avatar_operations where owner_id = caller and operation_key = p_key;
  if found then
    if prior.asset_id is distinct from p_asset then raise exception 'Idempotency conflict' using errcode = '23505'; end if;
    return;
  end if;
  perform private.media_replace_avatar(p_asset);
  insert into private.media_avatar_operations(owner_id, operation_key, asset_id) values(caller,p_key,p_asset);
end $$;

revoke all on function public.create_media_post(uuid,text,uuid,text), public.set_media_avatar(uuid,uuid) from public, anon, authenticated, media_backend;
grant execute on function public.create_media_post(uuid,text,uuid,text), public.set_media_avatar(uuid,uuid) to authenticated;

create function private.media_claim(p_token uuid) returns table(asset_id uuid, public_id text, uncertain boolean)
language plpgsql security definer set search_path = '' as $$
declare job private.media_cleanup_jobs%rowtype; a private.media_assets%rowtype;
begin
  if p_token is null then raise exception 'Invalid token' using errcode = '22023'; end if;
  select ma.* into a from private.media_assets ma join private.media_cleanup_jobs j on j.asset_id = ma.id where j.next_attempt <= now() and (j.lease_until is null or j.lease_until <= now()) order by j.next_attempt for update of ma skip locked limit 1;
  if not found then return; end if;
  select * into job from private.media_cleanup_jobs j where j.asset_id = a.id and j.next_attempt <= now() and (j.lease_until is null or j.lease_until <= now()) for update;
  if not found then return; end if;
  if a.state not in ('cleanup_pending','upload_uncertain','deleting') or a.attachment_id is not null or exists (select 1 from public.posts p where p.image_public_id = a.public_id) or exists (select 1 from public.profiles p where p.avatar_public_id = a.public_id) then raise exception 'Asset is referenced'; end if;
  update private.media_assets set state = 'deleting' where id = a.id;
  update private.media_cleanup_jobs set lease_token = p_token, lease_until = now() + interval '2 minutes', attempts = attempts + 1 where media_cleanup_jobs.asset_id = a.id;
  return query select a.id, a.public_id, job.uncertain;
end $$;

create function private.media_finish(p_asset uuid, p_token uuid, p_success boolean, p_category text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare job private.media_cleanup_jobs%rowtype;
begin
  if p_success is null or (p_category is not null and p_category not in ('provider','timeout','unknown')) then raise exception 'Invalid result' using errcode = '22023'; end if;
  perform 1 from private.media_assets where id = p_asset and state = 'deleting' and attachment_id is null for update;
  if not found then return false; end if;
  select * into job from private.media_cleanup_jobs where asset_id = p_asset and lease_token = p_token and lease_until > now() for update;
  if not found then return false; end if;
  if p_success and not job.uncertain then
    update private.media_assets set state = 'deleted' where id = p_asset;
    delete from private.media_cleanup_jobs where asset_id = p_asset;
  else
    update private.media_assets set state = case when job.uncertain then 'upload_uncertain' else 'cleanup_pending' end where id = p_asset;
    update private.media_cleanup_jobs set lease_token = null, lease_until = null, failure_category = p_category, next_attempt = now() + pg_catalog.make_interval(secs => least(86400, 60 * (2 ^ least(job.attempts,10))::integer)) where asset_id = p_asset;
  end if;
  return true;
end $$;

create function private.media_recover_uploads() returns integer language plpgsql security definer set search_path = '' as $$
declare item uuid; count_recovered integer := 0;
begin
  for item in select a.id from private.media_assets a join private.media_upload_operations o on o.asset_id = a.id where a.state = 'uploading' and o.lease_until <= now() for update of a skip locked limit 20 loop
    perform private.media_queue(item, true); count_recovered := count_recovered + 1;
  end loop;
  -- Ready assets never attached within the grace period become cleanup jobs.
  -- Locking the same asset row serializes recovery against attachment.
  for item in select a.id from private.media_assets a where a.state = 'ready' and a.ready_at <= now() - interval '1 hour' for update of a skip locked limit 20 loop
    perform private.media_queue(item, false); count_recovered := count_recovered + 1;
  end loop;
  return count_recovered;
end $$;

revoke all on function private.media_intent(uuid,text,uuid,text,text,uuid), private.media_complete(uuid,uuid,text,integer,integer), private.media_queue(uuid,boolean), private.media_deleted_resource(), private.media_attach_post(uuid,uuid,text), private.media_replace_avatar(uuid), private.media_claim(uuid), private.media_finish(uuid,uuid,boolean,text), private.media_recover_uploads() from public, anon, authenticated, media_backend;
grant usage on schema private to media_backend;
grant execute on function private.media_intent(uuid,text,uuid,text,text,uuid), private.media_complete(uuid,uuid,text,integer,integer), private.media_claim(uuid), private.media_finish(uuid,uuid,boolean,text), private.media_recover_uploads() to media_backend;
commit;

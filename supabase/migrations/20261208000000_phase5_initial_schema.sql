-- Initial Phase 5 schema. Apply only after reviewing Auth configuration and owner privileges.
begin;

-- Fail closed: these narrowly scoped definer functions must be owned by the
-- table owner, so their profile lookup does not recurse through RLS.
do $$ begin
  if current_user <> 'postgres' then
    raise exception 'Migration requires the postgres table owner';
  end if;
end $$;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

-- Unicode White_Space property (Unicode 15.1), explicitly listed to avoid
-- locale-dependent regex character classes. Zod must use the same set.
create function private.has_text(value text) returns boolean
language sql immutable strict parallel safe set search_path = ''
as $$ select pg_catalog.length(pg_catalog.translate(value,
  pg_catalog.chr(9)||pg_catalog.chr(10)||pg_catalog.chr(11)||pg_catalog.chr(12)||pg_catalog.chr(13)||
  pg_catalog.chr(32)||pg_catalog.chr(133)||pg_catalog.chr(160)||pg_catalog.chr(5760)||
  pg_catalog.chr(8192)||pg_catalog.chr(8193)||pg_catalog.chr(8194)||pg_catalog.chr(8195)||
  pg_catalog.chr(8196)||pg_catalog.chr(8197)||pg_catalog.chr(8198)||pg_catalog.chr(8199)||
  pg_catalog.chr(8200)||pg_catalog.chr(8201)||pg_catalog.chr(8202)||pg_catalog.chr(8232)||
  pg_catalog.chr(8233)||pg_catalog.chr(8239)||pg_catalog.chr(8287)||pg_catalog.chr(12288), '')) > 0 $$;
revoke all on function private.has_text(text) from public, anon, authenticated;
grant execute on function private.has_text(text) to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,15}$'),
  display_name text not null check (char_length(display_name) between 1 and 50 and private.has_text(display_name)),
  bio text check (char_length(bio) <= 160),
  avatar_url text, avatar_public_id text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check ((avatar_url is null and avatar_public_id is null) or
    (avatar_url is not null and avatar_public_id is not null and private.has_text(avatar_url) and private.has_text(avatar_public_id)))
);
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null default '' check (char_length(content) <= 280),
  image_url text, image_public_id text, image_alt_text text,
  created_at timestamptz not null default now(),
  check (private.has_text(content) or image_url is not null),
  check ((image_url is null and image_public_id is null and image_alt_text is null) or
    (image_url is not null and image_public_id is not null and private.has_text(image_url) and private.has_text(image_public_id)
      and (image_alt_text is null or (char_length(image_alt_text) <= 500 and private.has_text(image_alt_text)))))
);
create table public.likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (user_id, post_id)
);
create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create table public.replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 280 and private.has_text(content)),
  created_at timestamptz not null default now(), unique (id, post_id)
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('follow', 'like', 'reply')),
  post_id uuid references public.posts(id) on delete cascade,
  reply_id uuid,
  is_read boolean not null default false, created_at timestamptz not null default now(),
  foreign key (reply_id, post_id) references public.replies(id, post_id) on delete cascade,
  check (recipient_id <> actor_id),
  check ((type = 'follow' and post_id is null and reply_id is null) or
    (type = 'like' and post_id is not null and reply_id is null) or
    (type = 'reply' and post_id is not null and reply_id is not null))
);

create index posts_author_order on public.posts(user_id, created_at desc, id desc);
create index likes_post on public.likes(post_id);
create index follows_incoming_order on public.follows(following_id, created_at desc, follower_id desc);
create index follows_outgoing_order on public.follows(follower_id, created_at desc, following_id desc);
create index replies_post_order on public.replies(post_id, created_at asc, id asc);
create index replies_author on public.replies(user_id);
create index notifications_recipient_order on public.notifications(recipient_id, created_at desc, id desc);
create index notifications_unread_order on public.notifications(recipient_id, created_at desc, id desc) where not is_read;
create index notifications_actor on public.notifications(actor_id);
create index notifications_post on public.notifications(post_id) where post_id is not null;
create unique index notifications_follow_once on public.notifications(recipient_id, actor_id) where type = 'follow';
create unique index notifications_like_once on public.notifications(recipient_id, actor_id, post_id) where type = 'like';
create unique index notifications_reply_once on public.notifications(reply_id) where reply_id is not null;

create function private.is_onboarded() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.profiles where id = (select auth.uid())) $$;
revoke all on function private.is_onboarded() from public, anon, authenticated;
grant execute on function private.is_onboarded() to authenticated;

create function public.complete_onboarding(p_username text, p_display_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid();
begin
  if caller is null or not exists (select 1 from auth.users u where u.id = caller and u.email is not null and u.email_confirmed_at is not null and not coalesce(u.is_anonymous, false)) then
    raise exception 'Verified email required' using errcode = '42501';
  end if;
  insert into public.profiles(id, username, display_name) values (caller, p_username, p_display_name);
end $$;
revoke all on function public.complete_onboarding(text, text) from public, anon, authenticated;
grant execute on function public.complete_onboarding(text, text) to authenticated;

create function private.touch_profile() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
revoke all on function private.touch_profile() from public, anon, authenticated;
create trigger profiles_touch before update on public.profiles for each row execute function private.touch_profile();

create function private.notify_follow() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications(recipient_id, actor_id, type) values (new.following_id, new.follower_id, 'follow');
    return new;
  end if;
  delete from public.notifications where type = 'follow' and recipient_id = old.following_id and actor_id = old.follower_id;
  return old;
end $$;
create function private.notify_like() returns trigger language plpgsql security definer set search_path = '' as $$
declare owner_id uuid;
begin
  if tg_op = 'INSERT' then
    select user_id into strict owner_id from public.posts where id = new.post_id;
    if owner_id <> new.user_id then
      insert into public.notifications(recipient_id, actor_id, type, post_id) values (owner_id, new.user_id, 'like', new.post_id);
    end if;
    return new;
  end if;
  delete from public.notifications where type = 'like' and post_id = old.post_id and actor_id = old.user_id;
  return old;
end $$;
create function private.notify_reply() returns trigger language plpgsql security definer set search_path = '' as $$
declare owner_id uuid;
begin
  select user_id into strict owner_id from public.posts where id = new.post_id;
  if owner_id <> new.user_id then
    insert into public.notifications(recipient_id, actor_id, type, post_id, reply_id) values (owner_id, new.user_id, 'reply', new.post_id, new.id);
  end if;
  return new;
end $$;
revoke all on function private.notify_follow(), private.notify_like(), private.notify_reply() from public, anon, authenticated;
create trigger follows_notify after insert or delete on public.follows for each row execute function private.notify_follow();
create trigger likes_notify after insert or delete on public.likes for each row execute function private.notify_like();
create trigger replies_notify after insert on public.replies for each row execute function private.notify_reply();

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;
alter table public.follows enable row level security;
alter table public.replies enable row level security;
alter table public.notifications enable row level security;
revoke all on public.profiles, public.posts, public.likes, public.follows, public.replies, public.notifications from public, anon, authenticated;
grant select on public.profiles, public.posts, public.likes, public.follows, public.replies, public.notifications to authenticated;
grant update (username, display_name, bio) on public.profiles to authenticated;
grant insert (user_id, content), delete on public.posts to authenticated;
grant insert (user_id, post_id), delete on public.likes to authenticated;
grant insert (follower_id, following_id), delete on public.follows to authenticated;
grant insert (user_id, post_id, content), delete on public.replies to authenticated;
grant update (is_read) on public.notifications to authenticated;

create policy profiles_read on public.profiles for select to authenticated using ((select private.is_onboarded()));
create policy profiles_update on public.profiles for update to authenticated using ((select private.is_onboarded()) and id = (select auth.uid())) with check ((select private.is_onboarded()) and id = (select auth.uid()));
create policy posts_read on public.posts for select to authenticated using ((select private.is_onboarded()));
create policy posts_insert on public.posts for insert to authenticated with check ((select private.is_onboarded()) and user_id = (select auth.uid()));
create policy posts_delete on public.posts for delete to authenticated using ((select private.is_onboarded()) and user_id = (select auth.uid()));
create policy likes_read on public.likes for select to authenticated using ((select private.is_onboarded()));
create policy likes_insert on public.likes for insert to authenticated with check ((select private.is_onboarded()) and user_id = (select auth.uid()));
create policy likes_delete on public.likes for delete to authenticated using ((select private.is_onboarded()) and user_id = (select auth.uid()));
create policy follows_read on public.follows for select to authenticated using ((select private.is_onboarded()));
create policy follows_insert on public.follows for insert to authenticated with check ((select private.is_onboarded()) and follower_id = (select auth.uid()));
create policy follows_delete on public.follows for delete to authenticated using ((select private.is_onboarded()) and follower_id = (select auth.uid()));
create policy replies_read on public.replies for select to authenticated using ((select private.is_onboarded()));
create policy replies_insert on public.replies for insert to authenticated with check ((select private.is_onboarded()) and user_id = (select auth.uid()));
create policy replies_delete on public.replies for delete to authenticated using ((select private.is_onboarded()) and user_id = (select auth.uid()));
create policy notifications_read on public.notifications for select to authenticated using ((select private.is_onboarded()) and recipient_id = (select auth.uid()));
create policy notifications_update on public.notifications for update to authenticated using ((select private.is_onboarded()) and recipient_id = (select auth.uid())) with check ((select private.is_onboarded()) and recipient_id = (select auth.uid()));

commit;

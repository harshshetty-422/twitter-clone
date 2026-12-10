-- Read-only catalog report. Confirm the main project reference before running.
-- Review every section; this report does not apply or approve a migration.
with required_columns(table_name, column_name, expected_type) as (values
  ('profiles','id','uuid'), ('profiles','username','text'), ('profiles','display_name','text'), ('profiles','avatar_url','text'),
  ('posts','id','uuid'), ('posts','user_id','uuid'), ('posts','content','text'), ('posts','created_at','timestamp with time zone'), ('posts','idempotency_key','uuid'),
  ('follows','follower_id','uuid'), ('follows','following_id','uuid'), ('follows','created_at','timestamp with time zone')
), required_tables(name) as (values ('profiles'),('posts'),('follows'),('likes'),('replies'),('notifications')),
tables as (
  select t.name, c.oid, c.relkind, pg_get_userbyid(c.relowner) as owner, c.relrowsecurity, c.relforcerowsecurity
  from required_tables t left join pg_namespace n on n.nspname='public'
  left join pg_class c on c.relnamespace=n.oid and c.relname=t.name and c.relkind in ('r','p')
), columns as (
  select r.table_name,r.column_name,r.expected_type,
    format_type(a.atttypid,a.atttypmod) as actual_type, a.attnotnull,
    coalesce(format_type(a.atttypid,a.atttypmod)=r.expected_type,false) as matches
  from required_columns r left join tables t on t.name=r.table_name
  left join pg_attribute a on a.attrelid=t.oid and a.attname=r.column_name and a.attnum>0 and not a.attisdropped
), policies as (
  select t.name as table_name, p.polname, p.polpermissive, p.polcmd,
    array(select case when x=0 then 'PUBLIC' else coalesce(pg_get_userbyid(x),'unknown') end from unnest(p.polroles) x) as roles,
    pg_get_expr(p.polqual,p.polrelid) as using_expression, pg_get_expr(p.polwithcheck,p.polrelid) as check_expression
  from tables t join pg_policy p on p.polrelid=t.oid
), indexes as (
  select t.name as table_name, ci.relname as index_name, i.indisvalid, i.indisready, pg_get_indexdef(i.indexrelid) as definition
  from tables t join pg_index i on i.indrelid=t.oid join pg_class ci on ci.oid=i.indexrelid
  where t.name in ('posts','follows')
), grants as (
  select t.name, case when t.oid is null or to_regrole('authenticated') is null then null else has_table_privilege('authenticated',t.oid,'SELECT') end as authenticated_select,
    case when t.oid is null or to_regrole('anon') is null then null else has_table_privilege('anon',t.oid,'SELECT') end as anon_select
  from tables t where t.name in ('profiles','posts','follows')
), helpers as (
  select n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) as arguments,
    pg_get_userbyid(p.proowner) as owner, p.prosecdef, p.provolatile, p.proconfig,
    pg_get_functiondef(p.oid) as definition, p.proacl::text as acl,
    case when to_regrole('authenticated') is null then null else has_function_privilege('authenticated',p.oid,'EXECUTE') end as authenticated_execute,
    case when to_regrole('anon') is null then null else has_function_privilege('anon',p.oid,'EXECUTE') end as anon_execute
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where (n.nspname='auth' and p.proname='uid') or (n.nspname='private' and p.proname='is_onboarded') or (n.nspname='public' and p.proname='complete_onboarding')
), conflicts as (
  select 'relation' as kind, n.nspname, c.relname as name, c.relkind::text as detail
  from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='posts_feed_order'
  union all select 'function', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='home_feed'
)
select jsonb_build_object(
  'context', jsonb_build_object('database',current_database(),'current_user',current_user,
    'postgres_role_exists',to_regrole('postgres') is not null,'authenticated_role_exists',to_regrole('authenticated') is not null,'anon_role_exists',to_regrole('anon') is not null,
    'authenticated_public_usage',case when to_regrole('authenticated') is null then null else has_schema_privilege('authenticated','public','USAGE') end,
    'authenticated_private_usage',case when to_regrole('authenticated') is null or to_regnamespace('private') is null then null else has_schema_privilege('authenticated','private','USAGE') end,
    'current_user_public_create',has_schema_privilege(current_user,'public','CREATE')),
  'tables',(select coalesce(jsonb_agg(to_jsonb(t) order by name),'[]'::jsonb) from tables t),
  'columns',(select coalesce(jsonb_agg(to_jsonb(c) order by table_name,column_name),'[]'::jsonb) from columns c),
  'policies',(select coalesce(jsonb_agg(to_jsonb(p) order by table_name,polname),'[]'::jsonb) from policies p),
  'indexes',(select coalesce(jsonb_agg(to_jsonb(i) order by table_name,index_name),'[]'::jsonb) from indexes i),
  'read_grants',(select coalesce(jsonb_agg(to_jsonb(g) order by name),'[]'::jsonb) from grants g),
  'auth_helpers',(select coalesce(jsonb_agg(to_jsonb(h) order by nspname,proname,arguments),'[]'::jsonb) from helpers h),
  'name_conflicts',(select coalesce(jsonb_agg(to_jsonb(c) order by kind,name,detail),'[]'::jsonb) from conflicts c)
) as home_feed_preflight;

-- Read-only effective-privilege audit for the separately provisioned media_backend login.
-- Run as an authorized auditor. It returns only catalog metadata and privilege summaries.
-- PostgreSQL 15+ compatible: newer membership options are read via to_jsonb.
with recursive
target as (
  select oid, rolname, rolcanlogin, rolsuper, rolinherit, rolcreaterole, rolcreatedb,
         rolreplication, rolbypassrls
  from pg_catalog.pg_roles where rolname = 'media_backend'
),
membership as (
  select m.member, m.roleid, m.admin_option,
         coalesce((pg_catalog.to_jsonb(m)->>'inherit_option')::boolean, true) as inherit_option,
         coalesce((pg_catalog.to_jsonb(m)->>'set_option')::boolean, true) as set_option,
         pg_catalog.to_jsonb(m) ? 'inherit_option' as options_supported
  from pg_catalog.pg_auth_members m
),
reachable(role_oid, path, inherit_path, set_role_path, admin_path, options_supported) as (
  select m.roleid, array[t.oid, m.roleid]::oid[], m.inherit_option, m.set_option, m.admin_option, m.options_supported
  from target t join membership m on m.member = t.oid
  union all
  select m.roleid, r.path || m.roleid, r.inherit_path and m.inherit_option,
         r.set_role_path and m.set_option, r.admin_path or m.admin_option, r.options_supported and m.options_supported
  from reachable r join membership m on m.member = r.role_oid
  where not m.roleid = any(r.path)
),
relevant_grantees as (
  select oid as grantee from target union select role_oid from reachable union select 0::oid
),
expected_media(signature) as (
  values
    ('private.media_intent(uuid,text,uuid,text,text,uuid)'::text),
    ('private.media_complete(uuid,uuid,text,integer,integer)'::text),
    ('private.media_claim(uuid)'::text),
    ('private.media_finish(uuid,uuid,boolean,text)'::text),
    ('private.media_recover_uploads()'::text),
    ('private.media_avatar_upload_intent(uuid,uuid,text,text,uuid)'::text),
    ('private.media_post_upload_intent(uuid,uuid,text,text,uuid)'::text)
),
expected_functions as (
  select signature, pg_catalog.to_regprocedure(signature) as oid from expected_media
),
app_functions as (
  select p.oid, n.nspname, p.oid::pg_catalog.regprocedure::text as signature,
         p.prorettype = 'pg_catalog.event_trigger'::pg_catalog.regtype as is_event_trigger
  from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private')
),
effective_app_execute as (
  select f.*, pg_catalog.has_schema_privilege(t.oid, f.nspname, 'USAGE') as schema_usage
  from target t cross join app_functions f
  where pg_catalog.has_function_privilege(t.oid, f.oid, 'EXECUTE')
),
callable_app_functions as (select * from effective_app_execute where schema_usage and not is_event_trigger),
missing_expected as (
  select e.signature from expected_functions e left join callable_app_functions f on f.oid = e.oid
  where e.oid is null or f.oid is null
),
unexpected_callable as (
  select f.signature from callable_app_functions f left join expected_functions e on e.oid = f.oid where e.oid is null
),
unexpected_effective as (
  select f.signature from effective_app_execute f left join expected_functions e on e.oid = f.oid where e.oid is null and not f.is_event_trigger
),
app_table_privileges as (
  select n.nspname, c.relname, c.relkind, v.privilege
  from target t join pg_catalog.pg_class c on c.relkind in ('r','p','v','m','f')
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) v(privilege)
  where n.nspname in ('public', 'private') and pg_catalog.has_table_privilege(t.oid, c.oid, v.privilege)
),
app_column_privileges as (
  select n.nspname, c.relname, a.attname, v.privilege
  from target t join pg_catalog.pg_attribute a on a.attnum > 0 and not a.attisdropped
  join pg_catalog.pg_class c on c.oid = a.attrelid and c.relkind in ('r','p','v','m','f')
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('REFERENCES')) v(privilege)
  where n.nspname in ('public', 'private') and pg_catalog.has_column_privilege(t.oid, c.oid, a.attnum, v.privilege)
),
app_sequence_privileges as (
  select n.nspname, c.relname, v.privilege
  from target t join pg_catalog.pg_class c on c.relkind = 'S'
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  cross join (values ('USAGE'), ('SELECT'), ('UPDATE')) v(privilege)
  where n.nspname in ('public', 'private') and pg_catalog.has_sequence_privilege(t.oid, c.oid, v.privilege)
),
provider_privileges as (
  select n.nspname, 'schema'::text as object_kind, count(*) as privilege_count
  from target t join pg_catalog.pg_namespace n on n.nspname not in ('public','private','information_schema')
  cross join (values ('USAGE'), ('CREATE')) v(privilege)
  where n.nspname !~ '^pg_' and pg_catalog.has_schema_privilege(t.oid, n.oid, v.privilege) group by n.nspname
  union all
  select n.nspname, 'table'::text, count(*)
  from target t join pg_catalog.pg_class c on c.relkind in ('r','p','v','m','f')
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) v(privilege)
  where n.nspname not in ('public','private','information_schema') and n.nspname !~ '^pg_'
    and pg_catalog.has_table_privilege(t.oid, c.oid, v.privilege) group by n.nspname
  union all
  select n.nspname, 'column'::text, count(*)
  from target t join pg_catalog.pg_attribute a on a.attnum > 0 and not a.attisdropped
  join pg_catalog.pg_class c on c.oid = a.attrelid and c.relkind in ('r','p','v','m','f')
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('REFERENCES')) v(privilege)
  where n.nspname not in ('public','private','information_schema') and n.nspname !~ '^pg_'
    and pg_catalog.has_column_privilege(t.oid, c.oid, a.attnum, v.privilege) group by n.nspname
  union all
  select n.nspname, 'sequence'::text, count(*)
  from target t join pg_catalog.pg_class c on c.relkind = 'S' join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  cross join (values ('USAGE'), ('SELECT'), ('UPDATE')) v(privilege)
  where n.nspname not in ('public','private','information_schema') and n.nspname !~ '^pg_'
    and pg_catalog.has_sequence_privilege(t.oid, c.oid, v.privilege) group by n.nspname
  union all
  select n.nspname, case when pg_catalog.has_schema_privilege(t.oid, n.oid, 'USAGE') then 'function_execute_callable' else 'function_execute_without_schema_usage' end, count(*)
  from target t join pg_catalog.pg_proc p on true join pg_catalog.pg_namespace n on n.oid = p.pronamespace
  where n.nspname not in ('public','private','information_schema') and n.nspname !~ '^pg_'
    and pg_catalog.has_function_privilege(t.oid, p.oid, 'EXECUTE')
  group by n.nspname, pg_catalog.has_schema_privilege(t.oid, n.oid, 'USAGE')
),
relevant_default_acls as (
  select n.nspname, pg_catalog.pg_get_userbyid(d.defaclrole) as owner, d.defaclobjtype,
         coalesce(pg_catalog.pg_get_userbyid(x.grantee), 'PUBLIC') as grantee, x.privilege_type, x.is_grantable
  from pg_catalog.pg_default_acl d left join pg_catalog.pg_namespace n on n.oid = d.defaclnamespace
  cross join lateral pg_catalog.aclexplode(d.defaclacl) x
  where x.grantee in (select grantee from relevant_grantees)
),
results as (
  select 10 as sort_order,
    case when not exists (select 1 from target) then 'FAIL'
         when exists (select 1 from target where not rolcanlogin or rolsuper or rolcreaterole or rolcreatedb or rolreplication or rolbypassrls) then 'FAIL'
         when exists (select 1 from target where rolinherit) then 'REVIEW' else 'PASS' end as status,
    'role_identity_and_attributes'::text as check_name,
    coalesce((select pg_catalog.jsonb_build_object('role',rolname,'login',rolcanlogin,'superuser',rolsuper,'inherit',rolinherit,'create_role',rolcreaterole,'create_database',rolcreatedb,'replication',rolreplication,'bypass_rls',rolbypassrls,'action',case when rolinherit then 'Use NOINHERIT unless a documented need exists; memberships remain prohibited.' end) from target), '{"action":"Provision media_backend before continuing; no privilege results were evaluated."}'::jsonb) as details
  union all
  select 20, case when exists (select 1 from reachable) then 'FAIL' else 'PASS' end, 'direct_and_transitive_memberships',
    pg_catalog.jsonb_build_object('reachable_roles',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('role',r.rolname,'path_oids',q.path,'inherit_path',q.inherit_path,'set_role_path',q.set_role_path,'administrative_path',q.admin_path,'membership_options_reported',q.options_supported) order by r.rolname) from reachable q join pg_catalog.pg_roles r on r.oid=q.role_oid),'[]'::jsonb),'action','Any reachable role is outside the approved scope; remove it and re-audit.')
  from target
  union all
  select 30, case when not pg_catalog.has_database_privilege(t.oid,current_database(),'CONNECT') then 'FAIL'
                       when pg_catalog.has_database_privilege(t.oid,current_database(),'CREATE') then 'FAIL'
                       when pg_catalog.has_database_privilege(t.oid,current_database(),'TEMPORARY') then 'REVIEW' else 'PASS' end, 'effective_database_privileges',
    pg_catalog.jsonb_build_object('connect',pg_catalog.has_database_privilege(t.oid,current_database(),'CONNECT'),'create',pg_catalog.has_database_privilege(t.oid,current_database(),'CREATE'),'temporary',pg_catalog.has_database_privilege(t.oid,current_database(),'TEMPORARY'),'note','TEMPORARY can be inherited from PUBLIC; review it as a provider baseline, not as a required media privilege.')
  from target t
  union all
  select 40, case when not pg_catalog.has_schema_privilege(t.oid,'private','USAGE') or pg_catalog.has_schema_privilege(t.oid,'private','CREATE') or pg_catalog.has_schema_privilege(t.oid,'public','CREATE') then 'FAIL'
                       when pg_catalog.has_schema_privilege(t.oid,'public','USAGE') then 'REVIEW' else 'PASS' end, 'application_schema_privileges',
    pg_catalog.jsonb_build_object('private_usage',pg_catalog.has_schema_privilege(t.oid,'private','USAGE'),'private_create',pg_catalog.has_schema_privilege(t.oid,'private','CREATE'),'public_usage',pg_catalog.has_schema_privilege(t.oid,'public','USAGE'),'public_create',pg_catalog.has_schema_privilege(t.oid,'public','CREATE'))
  from target t
  union all
  select 50,case when exists(select 1 from app_table_privileges) then 'FAIL' else 'PASS' end,'effective_application_table_privileges',
    pg_catalog.jsonb_build_object('privileges',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('schema',nspname,'object',relname,'kind',relkind,'privilege',privilege) order by nspname,relname,privilege) from app_table_privileges),'[]'::jsonb),'action','No direct application table privileges are permitted.') from target
  union all
  select 60,case when exists(select 1 from app_column_privileges) then 'FAIL' else 'PASS' end,'effective_application_column_privileges',
    pg_catalog.jsonb_build_object('privileges',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('schema',nspname,'table',relname,'column',attname,'privilege',privilege) order by nspname,relname,attname,privilege) from app_column_privileges),'[]'::jsonb),'action','No direct application column privileges are permitted.') from target
  union all
  select 70,case when exists(select 1 from app_sequence_privileges) then 'FAIL' else 'PASS' end,'effective_application_sequence_privileges',
    pg_catalog.jsonb_build_object('privileges',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('schema',nspname,'sequence',relname,'privilege',privilege) order by nspname,relname,privilege) from app_sequence_privileges),'[]'::jsonb),'action','No direct application sequence privileges are permitted.') from target
  union all
  select 80,case when exists(select 1 from missing_expected) or exists(select 1 from unexpected_effective) then 'FAIL'
                       when exists(select 1 from effective_app_execute where not schema_usage or is_event_trigger) then 'REVIEW' else 'PASS' end,'exact_media_function_allow_list',
    pg_catalog.jsonb_build_object('required_callable',(select pg_catalog.jsonb_agg(signature order by signature) from expected_media),'missing_or_not_callable',coalesce((select pg_catalog.jsonb_agg(signature order by signature) from missing_expected),'[]'::jsonb),'unexpected_effective_execute',coalesce((select pg_catalog.jsonb_agg(signature order by signature) from unexpected_effective),'[]'::jsonb),'unexpected_callable',coalesce((select pg_catalog.jsonb_agg(signature order by signature) from unexpected_callable),'[]'::jsonb),'event_trigger_execute_review',coalesce((select pg_catalog.jsonb_agg(signature order by signature) from effective_app_execute where is_event_trigger),'[]'::jsonb),'execute_without_schema_usage',coalesce((select pg_catalog.jsonb_agg(signature order by signature) from effective_app_execute where not schema_usage),'[]'::jsonb),'note','Event-trigger functions cannot be called directly; review their provenance. Unapproved effective EXECUTE on other functions is a FAIL.') from target
  union all
  select 90,case when exists(select 1 from relevant_default_acls) then 'REVIEW' else 'PASS' end,'future_object_default_privileges',
    pg_catalog.jsonb_build_object('entries',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('owner',owner,'schema',nspname,'object_type',defaclobjtype,'grantee',grantee,'privilege',privilege_type,'grantable',is_grantable) order by owner,nspname,defaclobjtype,grantee,privilege_type) from relevant_default_acls),'[]'::jsonb),'note','Default ACLs affect future objects only. They do not replace current effective-privilege checks.') from target
  union all
  select 100,case when exists(select 1 from provider_privileges) then 'REVIEW' else 'PASS' end,'provider_managed_effective_privileges',
    pg_catalog.jsonb_build_object('summary',coalesce((select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('schema',nspname,'object_kind',object_kind,'effective_privilege_count',privilege_count) order by nspname,object_kind) from provider_privileges),'[]'::jsonb),'action','Compare each managed-schema privilege with the approved Supabase baseline. Access to net objects or unrelated SECURITY DEFINER functions is a FAIL, not an exception.') from target
)
select status, check_name, details from results order by sort_order;

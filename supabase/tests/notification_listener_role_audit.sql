-- Run after provisioning. Effective checks include PUBLIC and role inheritance.
-- This is read-only. Inspect all returned rows and role memberships as well.
select r.rolname, r.rolsuper, r.rolcreatedb, r.rolcreaterole, r.rolbypassrls, r.rolinherit,
       has_database_privilege(r.oid, current_database(), 'CONNECT') as can_connect
from pg_catalog.pg_roles r where r.rolname = 'notification_listener';
select p.privilege, has_database_privilege('notification_listener', current_database(), p.privilege) as allowed
from (values ('CONNECT'),('CREATE'),('TEMPORARY')) p(privilege);
select n.nspname, p.privilege from pg_catalog.pg_namespace n
cross join (values ('USAGE'),('CREATE')) p(privilege)
where n.nspname in ('public','private') and has_schema_privilege('notification_listener', n.oid, p.privilege);
select n.nspname, c.relname, p.privilege,
       has_table_privilege('notification_listener', c.oid, p.privilege) as allowed
from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
cross join (values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) p(privilege)
where n.nspname in ('public','private') and c.relkind in ('r','p','v','m','f')
  and has_table_privilege('notification_listener', c.oid, p.privilege);
select n.nspname, p.proname, pg_catalog.pg_get_function_identity_arguments(p.oid) as arguments
from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','private') and has_function_privilege('notification_listener', p.oid, 'EXECUTE');
select pg_catalog.pg_get_userbyid(roleid) as granted_role, pg_catalog.pg_get_userbyid(member) as member
from pg_catalog.pg_auth_members where member = (select oid from pg_catalog.pg_roles where rolname='notification_listener');

-- Additional attributes. The role must be a login without elevated flags;
-- review membership and effective privileges, not just direct grants.
select rolname, rolcanlogin, rolreplication
from pg_catalog.pg_roles where rolname = 'notification_listener';

-- All remaining checks use PostgreSQL's effective privilege functions, which
-- include PUBLIC and privileges available through inherited role membership.
-- "application" identifies this project's public/private schemas. Every other
-- non-system schema is labeled for managed/baseline review, not automatically
-- approved: compare each result against the project's actual Supabase baseline.
-- Rows list privileges that are effective, even if schema USAGE is absent.

select case when n.nspname in ('public','private') then 'application'
            else 'managed_or_other_review_baseline' end as privilege_scope,
       n.nspname as schema_name, v.privilege
from pg_catalog.pg_namespace n
cross join (values ('USAGE'), ('CREATE')) v(privilege)
where n.nspname <> 'information_schema' and n.nspname !~ '^pg_'
  and has_schema_privilege('notification_listener', n.oid, v.privilege)
order by privilege_scope, schema_name, v.privilege;

select case when n.nspname in ('public','private') then 'application'
            else 'managed_or_other_review_baseline' end as privilege_scope,
       n.nspname as schema_name, c.relname as object_name, c.relkind,
       v.privilege
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
                   ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) v(privilege)
where n.nspname <> 'information_schema' and n.nspname !~ '^pg_'
  and c.relkind in ('r','p','v','m','f')
  and has_table_privilege('notification_listener', c.oid, v.privilege)
order by privilege_scope, schema_name, object_name, v.privilege;

select case when n.nspname in ('public','private') then 'application'
            else 'managed_or_other_review_baseline' end as privilege_scope,
       n.nspname as schema_name, c.relname as object_name,
       a.attname as column_name, v.privilege
from pg_catalog.pg_attribute a
join pg_catalog.pg_class c on c.oid = a.attrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('REFERENCES')) v(privilege)
where n.nspname <> 'information_schema' and n.nspname !~ '^pg_'
  and c.relkind in ('r','p','v','m','f')
  and a.attnum > 0 and not a.attisdropped
  and has_column_privilege('notification_listener', c.oid, a.attnum, v.privilege)
order by privilege_scope, schema_name, object_name, column_name, v.privilege;

select case when n.nspname in ('public','private') then 'application'
            else 'managed_or_other_review_baseline' end as privilege_scope,
       n.nspname as schema_name, c.relname as sequence_name, v.privilege
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
cross join (values ('USAGE'), ('SELECT'), ('UPDATE')) v(privilege)
where n.nspname <> 'information_schema' and n.nspname !~ '^pg_'
  and c.relkind = 'S'
  and has_sequence_privilege('notification_listener', c.oid, v.privilege)
order by privilege_scope, schema_name, sequence_name, v.privilege;

select case when n.nspname in ('public','private') then 'application'
            else 'managed_or_other_review_baseline' end as privilege_scope,
       n.nspname as schema_name, p.proname as function_name,
       pg_catalog.pg_get_function_identity_arguments(p.oid) as arguments,
       'EXECUTE' as privilege
from pg_catalog.pg_proc p
join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname <> 'information_schema' and n.nspname !~ '^pg_'
  and has_function_privilege('notification_listener', p.oid, 'EXECUTE')
order by privilege_scope, schema_name, function_name, arguments;

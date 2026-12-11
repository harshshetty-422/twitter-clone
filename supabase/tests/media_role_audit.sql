-- Read-only audit for an isolated database after separate role provisioning.
-- Review every result before enabling media_backend. Run as an authorized auditor.
select rolname, rolsuper, rolinherit, rolcreaterole, rolcreatedb, rolcanlogin, rolbypassrls
from pg_catalog.pg_roles where rolname = 'media_backend';

select parent.rolname as granted_role, membership.admin_option
from pg_catalog.pg_auth_members membership
join pg_catalog.pg_roles member on member.oid = membership.member
join pg_catalog.pg_roles parent on parent.oid = membership.roleid
where member.rolname = 'media_backend';

select n.nspname, pg_catalog.has_schema_privilege('media_backend', n.oid, 'USAGE') as can_use,
       pg_catalog.has_schema_privilege('media_backend', n.oid, 'CREATE') as can_create
from pg_catalog.pg_namespace n order by n.nspname;

select n.nspname, c.relname, c.relkind,
       pg_catalog.has_table_privilege('media_backend', c.oid, 'SELECT') as can_select,
       pg_catalog.has_table_privilege('media_backend', c.oid, 'INSERT') as can_insert,
       pg_catalog.has_table_privilege('media_backend', c.oid, 'UPDATE') as can_update,
       pg_catalog.has_table_privilege('media_backend', c.oid, 'DELETE') as can_delete
from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('public', 'private', 'auth', 'storage', 'net', 'vault') and c.relkind in ('r','p','v','m','f')
order by n.nspname, c.relname;

select n.nspname, p.oid::pg_catalog.regprocedure as function_name, p.prosecdef,
       pg_catalog.has_function_privilege('media_backend', p.oid, 'EXECUTE') as can_execute
from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'private', 'auth', 'storage', 'net', 'vault')
order by n.nspname, p.oid::pg_catalog.regprocedure::text;

select d.defaclrole::pg_catalog.regrole as owner, n.nspname, d.defaclobjtype, d.defaclacl
from pg_catalog.pg_default_acl d left join pg_catalog.pg_namespace n on n.oid = d.defaclnamespace;

select extname, extversion from pg_catalog.pg_extension order by extname;
select datname, pg_catalog.has_database_privilege('media_backend', oid, 'CONNECT') as can_connect,
       pg_catalog.has_database_privilege('media_backend', oid, 'TEMPORARY') as can_create_temporary
from pg_catalog.pg_database where datname = current_database();
select p.oid::pg_catalog.regprocedure as function_name, p.proacl
from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'private' and p.proname like 'media_%' order by p.oid::pg_catalog.regprocedure::text;
-- Treat accessible net tables/functions, unrelated security-definer functions,
-- application-table privileges, memberships, role escalation and bypass RLS as
-- failures. PUBLIC access must be reviewed, not broadly revoked here.

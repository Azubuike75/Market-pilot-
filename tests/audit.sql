\pset format unaligned
\pset tuples_only on
select 'ANON-CALLABLE: ' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute') order by 1;
select 'AUTH-ONLY: ' || p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.prosecdef and not has_function_privilege('anon', p.oid, 'execute') and has_function_privilege('authenticated', p.oid, 'execute') order by 1;
select 'TABLE-ANON-GRANT: ' || table_name || ' ' || privilege_type from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public' order by 1;

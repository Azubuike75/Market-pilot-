-- Store orders can only come through your Worker. Works before and after phase 11.
do $$
declare f regprocedure;
begin
  for f in select oid::regprocedure from pg_proc where proname = 'place_store_order' and pronamespace = 'public'::regnamespace loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

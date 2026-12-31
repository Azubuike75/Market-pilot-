-- Run LAST, only after a test order with the security check has worked.
-- Store orders can then only come through your Worker. Running phase4 again would undo this.
revoke execute on function public.place_store_order(text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.place_store_order(text, text, text, text, text, text, text, jsonb) to service_role;

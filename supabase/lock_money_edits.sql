-- Run once in Supabase SQL Editor. Stops payments and expenses being edited; adding and deleting still work.
revoke update on public.payments, public.expenses from anon, authenticated;

-- Phase 12: how each delivery travels. Adds one column; existing deliveries are not changed.
alter table public.deliveries add column if not exists method text not null default ''
  check (method in ('', 'own', 'company', 'courier'));

-- Rebooking history: changing the rider or company on a failed delivery keeps the earlier attempt.
alter table public.deliveries add column if not exists past_attempts jsonb not null default '[]'::jsonb;

create or replace function public.keep_attempt() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null then new.past_attempts := old.past_attempts; end if;
  if old.status in ('failed', 'returned') and old.courier_name <> '' and new.courier_name is distinct from old.courier_name then
    new.past_attempts := old.past_attempts || jsonb_build_object(
      'courier', old.courier_name, 'reference', old.tracking_number,
      'cost', old.rider_cost, 'paid', old.rider_paid, 'replaced_at', now());
    new.rider_paid := false;
  end if;
  return new;
end;
$$;
drop trigger if exists deliveries_keep_attempt on public.deliveries;
create trigger deliveries_keep_attempt before update on public.deliveries for each row execute function public.keep_attempt();

-- Who entered each payment and expense. Older records stay blank (unknown).
alter table public.payments add column if not exists entered_by uuid;
alter table public.expenses add column if not exists entered_by uuid;

create or replace function public.stamp_entered_by() returns trigger language plpgsql as $$
begin
  new.entered_by := auth.uid();
  return new;
end;
$$;
drop trigger if exists payments_entered_by on public.payments;
create trigger payments_entered_by before insert on public.payments for each row execute function public.stamp_entered_by();
drop trigger if exists expenses_entered_by on public.expenses;
create trigger expenses_entered_by before insert on public.expenses for each row execute function public.stamp_entered_by();

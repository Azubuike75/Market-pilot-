-- MarketPilot Phase 6: team logins, activity log, store-order alert flag.
-- Run after phase5_market.sql, in 4 pieces (PIECE 1 to 4), each in a NEW empty SQL tab. Safe to run again.
-- Staff can use orders, products, payments, deliveries and see the activity log.
-- Only the owner can change business settings, billing and the team.

-- ===== PIECE 1: team tables and who-is-my-business =========================
create table if not exists public.team_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.team_invites (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  unique (business_id, email)
);
create index if not exists team_members_business_idx on public.team_members (business_id);
alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;
drop policy if exists "team sees members" on public.team_members;
create policy "team sees members" on public.team_members for select to authenticated using (business_id = public.my_business_id());
drop policy if exists "team sees invites" on public.team_invites;
create policy "team sees invites" on public.team_invites for select to authenticated using (business_id = public.my_business_id());
grant select on public.team_members, public.team_invites to authenticated;

-- A staff member works inside the owner's business. An owner works inside their own.
create or replace function public.my_business_id()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select coalesce(
    (select business_id from public.team_members where user_id = auth.uid()),
    (select id from public.businesses where owner_id = auth.uid() limit 1))
$$;

-- Staff may read their employer's business row (owners keep full control through the existing policy).
drop policy if exists "team reads business" on public.businesses;
create policy "team reads business" on public.businesses for select to authenticated using (id = public.my_business_id());

-- ===== PIECE 2: team functions ==============================================
create or replace function public.team_cap(p text)
returns int language sql immutable as $$
  select case p when 'starter' then 2 when 'business' then 5 when 'professional' then 15 else 1 end
$$;

create or replace function public.list_team()
returns jsonb
language plpgsql stable security definer
set search_path = public
as $$
declare
  v_biz uuid := public.my_business_id();
  v_owner uuid;
  v_plan text;
begin
  select owner_id into v_owner from public.businesses where id = v_biz;
  if v_owner is null then
    raise exception 'No business found for this account';
  end if;
  v_plan := public.effective_plan(v_biz);
  return jsonb_build_object(
    'is_owner', v_owner = auth.uid(),
    'cap', public.team_cap(v_plan),
    'owner_email', (select email from auth.users where id = v_owner),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'email', m.email) order by m.created_at)
                         from public.team_members m where m.business_id = v_biz), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'email', i.email) order by i.created_at)
                         from public.team_invites i where i.business_id = v_biz), '[]'::jsonb)
  );
end;
$$;

create or replace function public.invite_member(p_email text)
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_biz uuid := public.my_business_id();
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_cap int;
  v_used int;
begin
  if not exists (select 1 from public.businesses where id = v_biz and owner_id = auth.uid()) then
    raise exception 'Only the owner can invite people.';
  end if;
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then
    raise exception 'Enter a valid email address.';
  end if;
  if exists (select 1 from auth.users u join public.businesses b on b.owner_id = u.id where b.id = v_biz and lower(u.email) = v_email) then
    raise exception 'That is your own email.';
  end if;
  if exists (select 1 from public.team_members where business_id = v_biz and lower(email) = v_email) then
    raise exception 'That person is already on your team.';
  end if;
  v_cap := public.team_cap(public.effective_plan(v_biz));
  v_used := 1 + (select count(*) from public.team_members where business_id = v_biz)
              + (select count(*) from public.team_invites where business_id = v_biz and email <> v_email);
  if v_used >= v_cap then
    raise exception 'Your plan allows % login(s), including yours. Open Billing to upgrade.', v_cap;
  end if;
  insert into public.team_invites (business_id, email) values (v_biz, v_email) on conflict do nothing;
  return jsonb_build_object('invited', v_email);
end;
$$;

create or replace function public.cancel_invite(p_invite uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.businesses where id = public.my_business_id() and owner_id = auth.uid()) then
    raise exception 'Only the owner can change the team.';
  end if;
  delete from public.team_invites where id = p_invite and business_id = public.my_business_id();
end;
$$;

create or replace function public.remove_member(p_user uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.businesses where id = public.my_business_id() and owner_id = auth.uid()) then
    raise exception 'Only the owner can change the team.';
  end if;
  delete from public.team_members where user_id = p_user and business_id = public.my_business_id();
end;
$$;

-- Called after login. If this person was invited (and has confirmed their email), they join that business.
create or replace function public.accept_invites()
returns jsonb
language plpgsql security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_inv public.team_invites;
  v_own uuid;
begin
  if v_uid is null then
    return jsonb_build_object('joined', false);
  end if;
  if exists (select 1 from public.team_members where user_id = v_uid) then
    return jsonb_build_object('joined', false);
  end if;
  select lower(email) into v_email from auth.users where id = v_uid and email_confirmed_at is not null;
  if v_email is null then
    return jsonb_build_object('joined', false);
  end if;
  select * into v_inv from public.team_invites where email = v_email order by created_at limit 1;
  if not found then
    return jsonb_build_object('joined', false);
  end if;
  -- Never swallow a business that already has real data.
  select id into v_own from public.businesses where owner_id = v_uid;
  if v_own is not null and (exists (select 1 from public.products where business_id = v_own)
                         or exists (select 1 from public.orders where business_id = v_own)) then
    return jsonb_build_object('joined', false, 'reason', 'has_business');
  end if;
  if 1 + (select count(*) from public.team_members where business_id = v_inv.business_id)
       >= public.team_cap(public.effective_plan(v_inv.business_id)) then
    return jsonb_build_object('joined', false, 'reason', 'team_full');
  end if;
  insert into public.team_members (user_id, business_id, email) values (v_uid, v_inv.business_id, v_email);
  delete from public.team_invites where email = v_email;
  return jsonb_build_object('joined', true);
end;
$$;

revoke all on function public.list_team() from public, anon;
revoke all on function public.invite_member(text) from public, anon;
revoke all on function public.cancel_invite(uuid) from public, anon;
revoke all on function public.remove_member(uuid) from public, anon;
revoke all on function public.accept_invites() from public, anon;
grant execute on function public.list_team() to authenticated;
grant execute on function public.invite_member(text) to authenticated;
grant execute on function public.cancel_invite(uuid) to authenticated;
grant execute on function public.remove_member(uuid) to authenticated;
grant execute on function public.accept_invites() to authenticated;

-- ===== PIECE 3: activity log ================================================
-- Written only by triggers. Nobody can edit or delete entries from the app. A logging error never blocks a sale.
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  business_id uuid not null,
  at timestamptz not null default now(),
  actor text not null,
  action text not null,
  entity_id uuid,
  detail jsonb not null default '{}'::jsonb
);
create index if not exists audit_log_business_idx on public.audit_log (business_id, at desc);
alter table public.audit_log enable row level security;
drop policy if exists "team sees activity" on public.audit_log;
create policy "team sees activity" on public.audit_log for select to authenticated using (business_id = public.my_business_id());
grant select on public.audit_log to authenticated;

create or replace function public.audit_row()
returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  v_actor text := coalesce(nullif(auth.jwt() ->> 'email', ''), 'Online store or rider link');
  v_action text;
  v_detail jsonb := '{}'::jsonb;
  v_biz uuid;
  v_id uuid;
begin
  if tg_table_name = 'orders' then
    v_biz := new.business_id; v_id := new.id;
    if tg_op = 'INSERT' then
      v_action := 'order.created';
      v_detail := jsonb_build_object('customer', new.customer_name, 'total', new.total, 'source', new.source);
    elsif new.status is distinct from old.status then
      v_action := 'order.status';
      v_detail := jsonb_build_object('customer', new.customer_name, 'from', old.status, 'to', new.status);
    end if;
  elsif tg_table_name = 'payments' then
    if tg_op = 'INSERT' then
      v_biz := new.business_id; v_id := new.order_id; v_action := 'payment.added';
      v_detail := jsonb_build_object('amount', new.amount, 'method', new.method);
    else
      v_biz := old.business_id; v_id := old.order_id; v_action := 'payment.deleted';
      v_detail := jsonb_build_object('amount', old.amount, 'method', old.method);
    end if;
  elsif tg_table_name = 'products' then
    if tg_op = 'DELETE' then
      v_biz := old.business_id; v_id := old.id; v_action := 'product.deleted';
      v_detail := jsonb_build_object('name', old.name);
    elsif new.price is distinct from old.price or new.cost_price is distinct from old.cost_price then
      v_biz := new.business_id; v_id := new.id; v_action := 'product.price';
      v_detail := jsonb_build_object('name', new.name, 'price_from', old.price, 'price_to', new.price,
                                     'cost_from', old.cost_price, 'cost_to', new.cost_price);
    end if;
  elsif tg_table_name = 'deliveries' then
    if new.status is distinct from old.status then
      v_biz := new.business_id; v_id := new.order_id; v_action := 'delivery.status';
      v_detail := jsonb_build_object('waybill', new.waybill_no, 'from', old.status, 'to', new.status);
    end if;
  elsif tg_table_name = 'expenses' then
    v_biz := old.business_id; v_id := old.id; v_action := 'expense.deleted';
    v_detail := jsonb_build_object('label', old.label, 'amount', old.amount);
  end if;
  if v_action is not null then
    insert into public.audit_log (business_id, actor, action, entity_id, detail) values (v_biz, v_actor, v_action, v_id, v_detail);
  end if;
  return coalesce(new, old);
exception when others then
  return coalesce(new, old);
end;
$$;

drop trigger if exists audit_orders on public.orders;
create trigger audit_orders after insert or update on public.orders for each row execute function public.audit_row();
drop trigger if exists audit_payments on public.payments;
create trigger audit_payments after insert or delete on public.payments for each row execute function public.audit_row();
drop trigger if exists audit_products on public.products;
create trigger audit_products after update or delete on public.products for each row execute function public.audit_row();
drop trigger if exists audit_deliveries on public.deliveries;
create trigger audit_deliveries after update on public.deliveries for each row execute function public.audit_row();
drop trigger if exists audit_expenses on public.expenses;
create trigger audit_expenses after delete on public.expenses for each row execute function public.audit_row();

-- ===== PIECE 4: store-order alert flag and plan text =========================
-- notified_at lets the notify-order function send exactly one email per store order.
alter table public.orders add column if not exists notified_at timestamptz;

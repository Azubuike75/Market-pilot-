-- MarketPilot Phase 7: Enterprise plan (unlimited logins) and branches.
-- Run after phase6_team_audit.sql, in 4 pieces (PIECE 1 to 4), each in a NEW empty SQL tab. Safe to run again.
-- Branches: orders (and their payments and deliveries) can belong to a branch. Staff can be limited to one branch.
-- Stock is shared by all branches (one stock count per product). Per-branch stock is not included.

-- ===== PIECE 1: Enterprise plan and limits ==================================
do $$
declare c record;
begin
  for c in select conname from pg_constraint where conrelid = 'public.subscriptions'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%professional%' loop
    execute format('alter table public.subscriptions drop constraint %I', c.conname);
  end loop;
  for c in select conname from pg_constraint where conrelid = 'public.billing_payments'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%professional%' loop
    execute format('alter table public.billing_payments drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.subscriptions add constraint subscriptions_plan_check
  check (plan in ('free', 'starter', 'business', 'professional', 'enterprise'));
alter table public.billing_payments add constraint billing_payments_plan_check
  check (plan in ('starter', 'business', 'professional', 'enterprise'));

create or replace function public.plan_limits(p text)
returns jsonb language sql immutable as $$
  select case p
    when 'starter' then '{"products": 200, "orders": null}'::jsonb
    when 'business' then '{"products": null, "orders": null}'::jsonb
    when 'professional' then '{"products": null, "orders": null}'::jsonb
    when 'enterprise' then '{"products": null, "orders": null}'::jsonb
    else '{"products": 25, "orders": 50}'::jsonb
  end
$$;

create or replace function public.team_cap(p text)
returns int language sql immutable as $$
  select case p when 'starter' then 2 when 'business' then 5 when 'professional' then 15 when 'enterprise' then 1000 else 1 end
$$;

create or replace function public.branch_cap(p text)
returns int language sql immutable as $$
  select case p when 'professional' then 3 when 'enterprise' then 1000 else 0 end
$$;

-- ===== PIECE 2: branches tables and who-can-see-what ========================
create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (length(btrim(name)) between 2 and 40),
  address text check (length(coalesce(address, '')) <= 200),
  created_at timestamptz not null default now()
);
create unique index if not exists branches_name_key on public.branches (business_id, lower(name));
alter table public.branches enable row level security;
drop policy if exists "team sees branches" on public.branches;
create policy "team sees branches" on public.branches for select to authenticated using (business_id = public.my_business_id());
grant select on public.branches to authenticated;

alter table public.orders add column if not exists branch_id uuid references public.branches (id) on delete set null;
create index if not exists orders_branch_idx on public.orders (branch_id);
alter table public.team_members add column if not exists branch_id uuid references public.branches (id) on delete restrict;
alter table public.team_invites add column if not exists branch_id uuid references public.branches (id) on delete cascade;

-- NULL means "all branches". Owners and unrestricted staff get NULL.
create or replace function public.my_branch_id()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select branch_id from public.team_members where user_id = auth.uid()
$$;

-- An order made by branch-restricted staff is automatically theirs.
create or replace function public.order_default_branch()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if new.branch_id is null and auth.uid() is not null then
    new.branch_id := public.my_branch_id();
  end if;
  return new;
end;
$$;
drop trigger if exists orders_default_branch on public.orders;
create trigger orders_default_branch before insert on public.orders for each row execute function public.order_default_branch();

-- Branch-restricted staff only see their branch's orders, and the payments, items and deliveries of those orders.
-- For everyone else (my_branch_id() is NULL) nothing changes.
drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders for all to authenticated
  using (business_id = public.my_business_id() and (public.my_branch_id() is null or branch_id = public.my_branch_id()))
  with check (business_id = public.my_business_id() and (public.my_branch_id() is null or branch_id = public.my_branch_id()));

drop policy if exists "own order items" on public.order_items;
create policy "own order items" on public.order_items for all to authenticated
  using (business_id = public.my_business_id() and exists (select 1 from public.orders o where o.id = order_items.order_id))
  with check (business_id = public.my_business_id() and exists (select 1 from public.orders o where o.id = order_items.order_id));

drop policy if exists "own payments" on public.payments;
create policy "own payments" on public.payments for all to authenticated
  using (business_id = public.my_business_id() and exists (select 1 from public.orders o where o.id = payments.order_id))
  with check (business_id = public.my_business_id() and exists (select 1 from public.orders o where o.id = payments.order_id));

drop policy if exists "own deliveries" on public.deliveries;
create policy "own deliveries" on public.deliveries for all to authenticated
  using (business_id = public.my_business_id() and exists (select 1 from public.orders o where o.id = deliveries.order_id))
  with check (business_id = public.my_business_id() and exists (select 1 from public.orders o where o.id = deliveries.order_id));

-- Company-wide expenses are for owners and unrestricted staff only.
drop policy if exists "own expenses" on public.expenses;
create policy "own expenses" on public.expenses for all to authenticated
  using (business_id = public.my_business_id() and public.my_branch_id() is null)
  with check (business_id = public.my_business_id() and public.my_branch_id() is null);

-- ===== PIECE 3: branch functions ============================================
create or replace function public.add_branch(p_name text, p_address text default '')
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_biz uuid := public.my_business_id();
  v_cap int;
  v_id uuid;
begin
  if not exists (select 1 from public.businesses where id = v_biz and owner_id = auth.uid()) then
    raise exception 'Only the owner can add branches.';
  end if;
  v_cap := public.branch_cap(public.effective_plan(v_biz));
  if v_cap = 0 then
    raise exception 'Branches are available on the Professional and Enterprise plans. Open Billing to upgrade.';
  end if;
  if (select count(*) from public.branches where business_id = v_biz) >= v_cap then
    raise exception 'Your plan allows % branch(es). Open Billing to upgrade.', v_cap;
  end if;
  if length(btrim(coalesce(p_name, ''))) < 2 or length(p_name) > 40 then
    raise exception 'Enter a branch name (2 to 40 letters).';
  end if;
  if exists (select 1 from public.branches where business_id = v_biz and lower(name) = lower(btrim(p_name))) then
    raise exception 'You already have a branch with that name.';
  end if;
  insert into public.branches (business_id, name, address) values (v_biz, btrim(p_name), nullif(btrim(coalesce(p_address, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.delete_branch(p_branch uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.businesses where id = public.my_business_id() and owner_id = auth.uid()) then
    raise exception 'Only the owner can delete branches.';
  end if;
  if exists (select 1 from public.team_members where branch_id = p_branch) then
    raise exception 'Remove or move the staff of this branch first.';
  end if;
  delete from public.branches where id = p_branch and business_id = public.my_business_id();
end;
$$;

create or replace function public.set_order_branch(p_order uuid, p_branch uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_biz uuid := public.my_business_id();
begin
  if public.my_branch_id() is not null then
    raise exception 'Only the owner or unrestricted staff can move an order to another branch.';
  end if;
  if p_branch is not null and not exists (select 1 from public.branches where id = p_branch and business_id = v_biz) then
    raise exception 'Branch not found.';
  end if;
  update public.orders set branch_id = p_branch where id = p_order and business_id = v_biz;
  if not found then
    raise exception 'Order not found.';
  end if;
end;
$$;

revoke all on function public.add_branch(text, text) from public, anon;
revoke all on function public.delete_branch(uuid) from public, anon;
revoke all on function public.set_order_branch(uuid, uuid) from public, anon;
grant execute on function public.add_branch(text, text) to authenticated;
grant execute on function public.delete_branch(uuid) to authenticated;
grant execute on function public.set_order_branch(uuid, uuid) to authenticated;

-- ===== PIECE 4: team functions with branches ================================
drop function if exists public.invite_member(text);
create or replace function public.invite_member(p_email text, p_branch uuid default null)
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
  if p_branch is not null and not exists (select 1 from public.branches where id = p_branch and business_id = v_biz) then
    raise exception 'Branch not found.';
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
  insert into public.team_invites (business_id, email, branch_id) values (v_biz, v_email, p_branch)
  on conflict (business_id, email) do update set branch_id = excluded.branch_id;
  return jsonb_build_object('invited', v_email);
end;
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
    'branch_cap', public.branch_cap(v_plan),
    'owner_email', (select email from auth.users where id = v_owner),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'email', m.email, 'branch_id', m.branch_id) order by m.created_at)
                         from public.team_members m where m.business_id = v_biz), '[]'::jsonb),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'email', i.email, 'branch_id', i.branch_id) order by i.created_at)
                         from public.team_invites i where i.business_id = v_biz), '[]'::jsonb)
  );
end;
$$;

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
  select id into v_own from public.businesses where owner_id = v_uid;
  if v_own is not null and (exists (select 1 from public.products where business_id = v_own)
                         or exists (select 1 from public.orders where business_id = v_own)) then
    return jsonb_build_object('joined', false, 'reason', 'has_business');
  end if;
  if 1 + (select count(*) from public.team_members where business_id = v_inv.business_id)
       >= public.team_cap(public.effective_plan(v_inv.business_id)) then
    return jsonb_build_object('joined', false, 'reason', 'team_full');
  end if;
  insert into public.team_members (user_id, business_id, email, branch_id) values (v_uid, v_inv.business_id, v_email, v_inv.branch_id);
  delete from public.team_invites where email = v_email;
  return jsonb_build_object('joined', true);
end;
$$;
revoke all on function public.invite_member(text, uuid) from public, anon;
revoke all on function public.list_team() from public, anon;
revoke all on function public.accept_invites() from public, anon;
grant execute on function public.invite_member(text, uuid) to authenticated;
grant execute on function public.list_team() to authenticated;
grant execute on function public.accept_invites() to authenticated;

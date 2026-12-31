-- Run once, after phase 11. Verified badge resets after changes; report floods cannot block real reports.
create or replace function public.guard_verified()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.verified := false;
    else
      new.verified := old.verified;
      -- A verified shop that changes its name or checked details must be checked again.
      if old.verified and (new.name, new.verify_photo_url, new.verify_address, new.verify_lat, new.verify_lng)
         is distinct from (old.name, old.verify_photo_url, old.verify_address, old.verify_lat, old.verify_lng) then
        new.verified := false;
        new.verify_requested_at := null;
      end if;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.report_shop(p_slug text, p_reason text, p_message text, p_contact text default '', p_order_ref text default '')
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_biz uuid;
  v_contact text := nullif(btrim(coalesce(p_contact, '')), '');
  v_id uuid;
  v_recent int;
begin
  select id into v_biz from public.businesses where store_enabled and store_slug = lower(btrim(coalesce(p_slug, '')));
  if v_biz is null then
    raise exception 'This store is not open.';
  end if;
  if p_reason not in ('not_delivered', 'wrong_item', 'scam', 'other') then
    raise exception 'Choose what went wrong.';
  end if;
  if length(btrim(coalesce(p_message, ''))) < 5 or length(p_message) > 500 then
    raise exception 'Tell us what happened (5 to 500 letters).';
  end if;
  if length(coalesce(p_contact, '')) > 80 then
    raise exception 'Contact is too long.';
  end if;
  select count(*) into v_recent from public.shop_reports where business_id = v_biz and created_at > now() - interval '1 hour';
  if v_recent >= 200 then
    raise exception 'Too many reports right now. Please try again later.';
  end if;
  if v_contact is not null and (select count(*) from public.shop_reports where contact = v_contact and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'You have already sent a few reports. Please wait before sending another.';
  end if;
  -- After 10 in an hour, reports are still saved but no longer emailed.
  insert into public.shop_reports (business_id, reason, message, contact, order_ref, notified_at)
  values (v_biz, p_reason, btrim(p_message), v_contact, left(upper(btrim(coalesce(p_order_ref, ''))), 20),
          case when v_recent >= 10 then now() end)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.report_shop(text, text, text, text, text) from public;
grant execute on function public.report_shop(text, text, text, text, text) to anon, authenticated;

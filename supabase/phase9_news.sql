-- Phase 9: news from people and groups. Waiting posts sit in their own table until you approve them.
create table if not exists public.news_submissions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null,
  body text not null,
  author text not null,
  created_at timestamptz not null default now()
);
alter table public.news_submissions enable row level security;
revoke all on public.news_submissions from anon, authenticated;

create or replace function public.submit_news(p_title text, p_body text, p_group text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  v_biz public.businesses;
  v_group text := left(btrim(coalesce(p_group, '')), 60);
begin
  select * into v_biz from public.businesses where owner_id = auth.uid() and id = public.my_business_id() for update;
  if not found then raise exception 'Only the account owner can post news.'; end if;
  if (select count(*) from public.news_submissions where business_id = v_biz.id) >= 3 then
    raise exception 'You already have 3 posts waiting for approval.';
  end if;
  if length(btrim(coalesce(p_title, ''))) not between 4 and 80 then raise exception 'Headline: 4 to 80 characters.'; end if;
  if length(btrim(coalesce(p_body, ''))) not between 10 and 1000 then raise exception 'Message: 10 to 1000 characters.'; end if;
  insert into public.news_submissions (business_id, title, body, author)
  values (v_biz.id, btrim(p_title), btrim(p_body),
          case when v_group = '' then v_biz.name else v_group || ' (account: ' || v_biz.name || ')' end);
end;
$$;

create or replace function public.admin_news_queue()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'Not allowed.'; end if;
  return coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at) from public.news_submissions s), '[]'::jsonb);
end;
$$;

create or replace function public.admin_review_news(p_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v public.news_submissions;
begin
  if not public.is_platform_admin() then raise exception 'Not allowed.'; end if;
  delete from public.news_submissions where id = p_id returning * into v;
  if found and p_approve then
    insert into public.news (title, body) values (v.title, v.body || E'\n\nPosted by ' || v.author);
  end if;
end;
$$;

revoke all on function public.submit_news(text, text, text) from public, anon;
revoke all on function public.admin_news_queue() from public, anon;
revoke all on function public.admin_review_news(uuid, boolean) from public, anon;
grant execute on function public.submit_news(text, text, text) to authenticated;
grant execute on function public.admin_news_queue() to authenticated;
grant execute on function public.admin_review_news(uuid, boolean) to authenticated;

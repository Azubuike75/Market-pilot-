# Runs every SQL script in order on a throwaway PostgreSQL 16, then the phase 11 checks. Run: bash tests/run-db11.sh   (LOCK=1 bash tests/run-db11.sh tests the phase 10 lock too)
set -e
H=$(cd "$(dirname "$0")" && pwd); P=/usr/lib/postgresql/16/bin; D=$(mktemp -d)
cp "$H"/../supabase/*.sql "$H"/phase8.sql "$H"/phase13.sql "$H"/phase15.sql "$D"/
cat > "$D"/shim8.sql <<'S'
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('email', (select email from auth.users where id = auth.uid())) $$;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id serial, bucket_id text, name text);
create function storage.foldername(n text) returns text[] language sql as $$ select string_to_array(n, '/') $$;
grant usage on schema public, auth to authenticated, anon;
grant execute on all functions in schema auth to authenticated, anon;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
S
chmod -R a+rwX "$D"
AS=""; [ "$(id -u)" = 0 ] && AS="runuser -u postgres --"
cd "$D"; PRE=""; [ -n "$LOCK" ] && PRE="phase10_lock_orders"
$AS $P/initdb -D "$D"/db -U postgres >/dev/null
$AS $P/pg_ctl -D "$D"/db -o "-k $D -c listen_addresses=''" -l "$D"/log -w start >/dev/null
trap '$AS $P/pg_ctl -D "$D"/db stop >/dev/null' EXIT
for f in shim8 schema phase2_analytics phase2_5_delivery phase3_billing phase4_store_rider phase5_market phase6_team_audit phase7_enterprise_branches phase8_safety_promos phase8_safety_promos phase8 $PRE phase11_trust_tracking phase11_fix phase12_transport phase13_transport_booking phase13_transport_booking phase14_quote_limits phase14_quote_limits phase15_referrals phase15_referrals phase13 phase15; do
  $AS psql -h "$D" -U postgres -v ON_ERROR_STOP=1 -q -f "$D/$f.sql" 2>&1 | grep -v NOTICE || true
  [ "${PIPESTATUS[0]}" = 0 ] || { echo "FAILED in $f"; exit 1; }
done

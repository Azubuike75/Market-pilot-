# Database test: needs PostgreSQL 16 server binaries. Run: bash tests/run-db-test.sh
set -e
H=$(cd "$(dirname "$0")" && pwd)
P=/usr/lib/postgresql/16/bin; D=$(mktemp -d); R=$H/../supabase
cp $R/schema.sql $R/phase2_analytics.sql $H/shim.sql $H/seed.sql $D/
chmod -R a+rwX $D
AS=""; [ "$(id -u)" = 0 ] && AS="runuser -u postgres --"
$AS $P/initdb -D $D/db -U postgres >/dev/null
$AS $P/pg_ctl -D $D/db -o "-k $D -c listen_addresses=''" -l $D/log -w start >/dev/null
q() { $AS psql -h $D -U postgres -v ON_ERROR_STOP=1 -qtA "$@"; }
q -f $D/shim.sql
q -f $D/schema.sql
q -c "grant select,insert,update,delete on all tables in schema public to authenticated"
q -f $D/phase2_analytics.sql; q -f $D/phase2_analytics.sql
q -f $D/seed.sql
for u in 11111111-1111-1111-1111-111111111111 22222222-2222-2222-2222-222222222222 33333333-3333-3333-3333-333333333333; do
  q -c "set app.uid='$u'" -c "set role authenticated" -c "select mp_insights('2026-12-12')" > $H/out-${u:0:1}.json
done
q -c "set role anon" -c "select mp_insights()" 2>&1 | grep -o "permission denied.*" || echo "ANON WAS ALLOWED"
$AS $P/pg_ctl -D $D/db stop >/dev/null
for n in 1:fixture 3:fixture-empty; do mv $H/out-${n%:*}.json $H/${n#*:}.json; done; rm $H/out-2.json; echo "Fixtures written. Now run: node --test tests/*.test.mjs"

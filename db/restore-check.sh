#!/usr/bin/env bash
# تجربة استعادة (الدفعة 13): يستعيد نسخة pg_dump في قاعدة فارغة معزولة ثم يتحقق أنها سليمة وقابلة للاستخدام.
# لا يلمس أي قاعدة غير TARGET_URL، ويرفض قاعدة فيها جداول.
#   TARGET_URL=postgresql://admin:...@host/restore_check ./db/restore-check.sh backups/fleet-....dump[.enc]
#   BACKUP_PASSPHRASE_FILE=... للنسخ المشفرة (.enc)
#   PG_RESTORE="docker exec -i <db container> pg_restore" لاستعمال pg_restore بإصدار الخادم نفسه (عميل أحدث يكتب إعدادات لا يعرفها خادم أقدم)
set -euo pipefail
dump="${1:?usage: restore-check.sh <dump file>}"
: "${TARGET_URL:?TARGET_URL is required (an empty database)}"
[ -f "$dump" ] || { echo "FAIL no such file: $dump"; exit 1; }
PSQL=(psql "$TARGET_URL" -X -q -tA -v ON_ERROR_STOP=1)
started=$(date +%s)

# 1) سلامة الملف: البصمة إن وُجدت، ثم فك التشفير إلى ملف مؤقت
if [ -f "$dump.sha256" ]; then
  (cd "$(dirname "$dump")" && sha256sum -c --quiet "$(basename "$dump").sha256") || { echo "FAIL checksum mismatch"; exit 1; }
  echo "PASS checksum"
fi
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
plain="$dump"
if [[ "$dump" == *.enc ]]; then
  : "${BACKUP_PASSPHRASE_FILE:?encrypted dump: set BACKUP_PASSPHRASE_FILE}"
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass "file:$BACKUP_PASSPHRASE_FILE" -in "$dump" -out "$work/plain.dump" || { echo "FAIL decrypt"; exit 1; }
  plain="$work/plain.dump"; echo "PASS decrypt"
fi
[ "$(head -c 5 "$plain")" = "PGDMP" ] || { echo "FAIL not a pg_dump archive"; exit 1; }

# 2) الهدف يجب أن يكون فارغًا: لا نستبدل قاعدة فيها بيانات أبدًا
n=$("${PSQL[@]}" -c "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema','tiger','tiger_data','topology') AND tablename <> 'spatial_ref_sys'")
[ "$n" = 0 ] || { echo "FAIL target database is not empty ($n tables): refusing"; exit 1; }

# 3) الاستعادة: الأدوار قد لا توجد في البيئة المعزولة، فتُستعاد الملكية والصلاحيات إلى المستخدم الحالي
read -r -a restore_cmd <<< "${PG_RESTORE:-pg_restore}"
"${restore_cmd[@]}" --no-owner --no-acl --exit-on-error -d "$TARGET_URL" < "$plain" 2>"$work/restore.err" || { echo "FAIL pg_restore"; tail -5 "$work/restore.err"; exit 1; }
echo "PASS pg_restore"

# 4) فحوص ما بعد الاستعادة
fail=0
check() { if [ "$2" = ok ]; then echo "PASS $1"; else echo "FAIL $1: $2"; fail=1; fi; }
last=$("${PSQL[@]}" -c "SELECT max(version) FROM public.schema_migrations")
check "migrations recorded (last: $last)" "$([ -n "$last" ] && echo ok || echo none)"
for t in org.tenant org.app_user org.membership fleet.asset workforce.worker ops.task billing.ledger_entry core.audit_log; do
  c=$("${PSQL[@]}" -c "SELECT count(*) FROM $t" 2>/dev/null || echo missing)
  check "table $t ($c rows)" "$([ "$c" != missing ] && echo ok || echo missing)"
done
norls=$("${PSQL[@]}" -c "SELECT count(*) FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid AND a.attname='tenant_id' WHERE c.relkind IN ('r','p') AND NOT c.relispartition AND NOT c.relrowsecurity")
check "row-level security kept on every tenant table" "$([ "$norls" = 0 ] && echo ok || echo "$norls tables without RLS")"
orphans=$("${PSQL[@]}" -c "SELECT count(*) FROM ops.task t WHERE NOT EXISTS (SELECT 1 FROM org.tenant x WHERE x.id = t.tenant_id)")
check "every task belongs to a company" "$([ "$orphans" = 0 ] && echo ok || echo "$orphans orphans")"
bal=$("${PSQL[@]}" -c "SELECT count(*) FROM (SELECT journal_id FROM billing.ledger_entry GROUP BY journal_id HAVING sum(amount) <> 0) j")
check "ledger journals balance" "$([ "$bal" = 0 ] && echo ok || echo "$bal unbalanced journals")"
postgis=$("${PSQL[@]}" -c "SELECT count(*) FROM pg_extension WHERE extname = 'postgis'")
check "postgis extension" "$([ "$postgis" = 1 ] && echo ok || echo missing)"

echo "restore check: $([ $fail = 0 ] && echo PASS || echo FAIL) in $(( $(date +%s) - started ))s, $(du -h "$plain" | cut -f1) dump"
exit $fail

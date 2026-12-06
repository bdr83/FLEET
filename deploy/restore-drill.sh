#!/usr/bin/env bash
# تجربة استعادة دورية في بيئة معزولة (الدفعة 13). لا تلمس قاعدة الإنتاج ولا حاوياتها:
# - تأخذ أحدث نسخة في backups/ (أو الملف المعطى)، وتفك تشفيرها إن كانت .enc.
# - تشغّل حاوية PostGIS مؤقتة بلا شبكة (--network none)، وتستعيد النسخة فيها، ثم تشغّل db/restore-check.sh داخلها.
# - تحذف الحاوية والملفات المؤقتة في كل الأحوال، وتكتب النتيجة في backups/restore-drill.log.
#   ./restore-drill.sh [backups/fleet-....dump[.enc]]
set -euo pipefail
cd "$(dirname "$0")"
env_get() { [ -f .env ] && grep -E "^$1=" .env | tail -1 | cut -d= -f2- || true; }
[ -n "${BACKUP_PASSPHRASE_FILE:-}" ] || BACKUP_PASSPHRASE_FILE=$(env_get BACKUP_PASSPHRASE_FILE)
dump="${1:-$(ls -1t backups/fleet-*.dump backups/fleet-*.dump.enc 2>/dev/null | head -1 || true)}"
[ -n "$dump" ] && [ -f "$dump" ] || { echo "FAIL no backup found in backups/"; exit 1; }
check_script="${RESTORE_CHECK:-./restore-check.sh}"
[ -f "$check_script" ] || check_script=../db/restore-check.sh
[ -f "$check_script" ] || { echo "FAIL restore-check.sh not found"; exit 1; }

name="fleet-restore-drill-$$"
work=$(mktemp -d); chmod 700 "$work"
cleanup() { docker rm -f "$name" >/dev/null 2>&1 || true; rm -rf "$work"; }
trap cleanup EXIT

{
  echo "== restore drill $(date -u +%FT%TZ) $dump"
  if [ -f "$dump.sha256" ]; then (cd "$(dirname "$dump")" && sha256sum -c --quiet "$(basename "$dump").sha256") && echo "PASS checksum"; fi
  plain="$work/drill.dump"
  if [[ "$dump" == *.enc ]]; then
    [ -r "${BACKUP_PASSPHRASE_FILE:-}" ] || { echo "FAIL encrypted backup and BACKUP_PASSPHRASE_FILE not readable"; exit 1; }
    openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass "file:$BACKUP_PASSPHRASE_FILE" -in "$dump" -out "$plain"
    echo "PASS decrypt"
  else
    cp "$dump" "$plain"
  fi
  docker run -d --name "$name" --network none -e POSTGRES_PASSWORD="$(openssl rand -hex 16)" -e POSTGRES_DB=drill \
    --memory 1g --cpus 1 postgis/postgis:16-3.4 >/dev/null
  for i in $(seq 1 60); do docker exec "$name" pg_isready -U postgres -d drill >/dev/null 2>&1 && break; sleep 2; done
  sleep 3 # the image restarts postgres once after its first-run scripts
  for i in $(seq 1 30); do docker exec "$name" pg_isready -U postgres -d drill >/dev/null 2>&1 && break; sleep 2; done
  docker cp "$plain" "$name:/tmp/drill.dump"
  docker cp "$check_script" "$name:/tmp/restore-check.sh"
  docker exec -e TARGET_URL="postgresql://postgres@/drill?host=/var/run/postgresql" "$name" bash /tmp/restore-check.sh /tmp/drill.dump
} 2>&1 | tee -a backups/restore-drill.log
exit "${PIPESTATUS[0]}"

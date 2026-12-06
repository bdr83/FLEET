#!/usr/bin/env bash
# نسخة احتياطية يومية لقاعدة البيانات (pg_dump بصيغة custom) تُحفظ BACKUP_KEEP_DAYS يومًا (افتراضيًا 14).
# cron على الخادم:  15 2 * * *  cd /opt/fleet/deploy && ./backup.sh >> backups/backup.log 2>&1
#
# الدفعة 13 (اختياري، من .env):
#   BACKUP_PASSPHRASE_FILE=/opt/fleet/backup.key   تشفير النسخة بـ AES-256 (openssl، PBKDF2) فتصبح .dump.enc
#                                                  احفظ نسخة من المفتاح خارج الخادم: بدونه لا تُستعاد النسخة.
#   BACKUP_S3_URI=s3://bucket/fleet                 رفع النسخة المشفرة إلى تخزين خارج الخادم (S3 أو متوافق)
#   BACKUP_S3_ENDPOINT=https://...                  لمزوّد غير AWS (مثل Cloudflare R2 أو Wasabi أو MinIO)
#   AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY / AWS_DEFAULT_REGION
# الرفع خارج الخادم يرفض النسخة غير المشفرة: فيها مواقع وبيانات عملاء.
set -euo pipefail
cd "$(dirname "$0")"
env_get() { [ -f .env ] && grep -E "^$1=" .env | tail -1 | cut -d= -f2- || true; }
for k in BACKUP_KEEP_DAYS BACKUP_PASSPHRASE_FILE BACKUP_S3_URI BACKUP_S3_ENDPOINT AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_DEFAULT_REGION; do
  [ -n "${!k:-}" ] || export "$k=$(env_get "$k")"
done
mkdir -p backups
f="backups/fleet-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose exec -T db pg_dump -U admin -d fleet -Fc > "$f.part"
# نسخة فارغة أو مقطوعة لا تُحفظ على أنها ناجحة
[ "$(head -c 5 "$f.part")" = "PGDMP" ] || { rm -f "$f.part"; echo "$(date -u +%FT%TZ) backup FAILED: not a pg_dump archive"; exit 1; }
if [ -n "${BACKUP_PASSPHRASE_FILE:-}" ]; then
  [ -r "$BACKUP_PASSPHRASE_FILE" ] || { rm -f "$f.part"; echo "backup FAILED: cannot read $BACKUP_PASSPHRASE_FILE"; exit 1; }
  openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass "file:$BACKUP_PASSPHRASE_FILE" -in "$f.part" -out "$f.enc.part"
  rm -f "$f.part"; f="$f.enc"; mv "$f.part" "$f"
else
  mv "$f.part" "$f"
fi
sha256sum "$f" | sed 's|backups/||' > "$f.sha256"
find backups -name 'fleet-*.dump*' -mtime +"${BACKUP_KEEP_DAYS:-14}" -delete
echo "$(date -u +%FT%TZ) backup ok $f $(du -h "$f" | cut -f1)"

if [ -n "${BACKUP_S3_URI:-}" ]; then
  case "$f" in *.enc) ;; *) echo "$(date -u +%FT%TZ) offsite SKIPPED: set BACKUP_PASSPHRASE_FILE first (no unencrypted copies off the server)"; exit 1 ;; esac
  ep=(); [ -n "${BACKUP_S3_ENDPOINT:-}" ] && ep=(--endpoint-url "$BACKUP_S3_ENDPOINT")
  for x in "$f" "$f.sha256"; do
    docker run --rm -v "$(pwd)/backups:/b:ro" -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY -e AWS_DEFAULT_REGION \
      amazon/aws-cli:2.22.0 s3 cp "/b/$(basename "$x")" "${BACKUP_S3_URI%/}/$(basename "$x")" "${ep[@]}" --only-show-errors
  done
  echo "$(date -u +%FT%TZ) offsite ok ${BACKUP_S3_URI%/}/$(basename "$f")"
fi

#!/usr/bin/env bash
# استعادة نسخة احتياطية: ./restore.sh backups/fleet-....dump   (أو .dump.enc مع BACKUP_PASSPHRASE_FILE)
# جرّب النسخة أولًا دون لمس الإنتاج: ./restore-drill.sh
# يوقف الخادم ولوحة التحكم، يستبدل قاعدة البيانات كاملة، ثم يشغّلهما. يطلب تأكيدًا قبل الحذف.
set -euo pipefail
cd "$(dirname "$0")"
f="${1:?usage: ./restore.sh backups/fleet-....dump}"
[ -f "$f" ] || { echo "no such file: $f"; exit 1; }
key=""
if [[ "$f" == *.enc ]]; then
  # يُتحقق من المفتاح وفك التشفير قبل حذف أي شيء
  key=${BACKUP_PASSPHRASE_FILE:-$(grep -E '^BACKUP_PASSPHRASE_FILE=' .env 2>/dev/null | tail -1 | cut -d= -f2-)}
  [ -r "$key" ] || { echo "نسخة مشفرة: حدد BACKUP_PASSPHRASE_FILE"; exit 1; }
  [ "$(openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass "file:$key" -in "$f" 2>/dev/null | head -c 5)" = PGDMP ] || { echo "تعذّر فك التشفير بهذا المفتاح"; exit 1; }
fi
read -r -p "سيُستبدل كل محتوى قاعدة البيانات بـ $f. اكتب restore للمتابعة: " ok
[ "$ok" = restore ] || { echo "أُلغيت"; exit 1; }
docker compose stop web api
docker compose exec -T db psql -U admin -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS fleet WITH (FORCE)" -c "CREATE DATABASE fleet"
# الأدوار على مستوى الخادم فتبقى؛ الاستعادة تحفظ المالكين والامتدادات والصلاحيات
if [[ "$f" == *.enc ]]; then
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -pass "file:$key" -in "$f" | docker compose exec -T db pg_restore -U admin -d fleet --exit-on-error
else
  docker compose exec -T db pg_restore -U admin -d fleet --exit-on-error < "$f"
fi
docker compose run --rm migrate   # يعيد صلاحية قاعدة البيانات لـ app_owner ويطبّق أي ترحيل أحدث من النسخة
docker compose up -d api web
echo "restored $f"

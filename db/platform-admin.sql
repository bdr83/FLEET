-- يجعل مستخدمًا موجودًا (سجّل الدخول مرة واحدة على الأقل) مشرفًا للمنصة. يُشغَّل بصلاحية مدير قاعدة البيانات فقط،
-- فلا يستطيع التطبيق ولا أي شركة منح هذه الصلاحية لنفسه.
--   psql "$ADMIN_DATABASE_URL" -v phone="'+9655XXXXXXX'" -f db/platform-admin.sql
-- للإلغاء:  UPDATE platform.admin SET revoked_at = now() WHERE user_id = (SELECT id FROM org.app_user WHERE phone = '+9655XXXXXXX');
\set ON_ERROR_STOP 1
SET ROLE app_owner;
INSERT INTO platform.admin (user_id, note)
SELECT id, 'added by db/platform-admin.sql' FROM org.app_user WHERE phone = :phone
ON CONFLICT (user_id) DO UPDATE SET revoked_at = NULL, added_at = now();
SELECT u.phone, a.added_at FROM platform.admin a JOIN org.app_user u ON u.id = a.user_id WHERE u.phone = :phone AND a.revoked_at IS NULL;

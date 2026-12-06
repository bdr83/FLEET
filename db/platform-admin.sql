-- يجعل مستخدمًا موجودًا (سجّل الدخول مرة واحدة على الأقل) مشرفًا للمنصة. يُشغَّل بصلاحية مدير قاعدة البيانات فقط،
-- فلا يستطيع التطبيق ولا أي شركة منح هذه الصلاحية لنفسه. who = رقم الجوال بصيغة +965... أو الإيميل.
--   psql "$ADMIN_DATABASE_URL" -v who='+9655XXXXXXX' -f db/platform-admin.sql
--   على الخادم: Actions → platform-admin → Run workflow
-- للإلغاء:  UPDATE platform.admin SET revoked_at = now() WHERE user_id = (SELECT id FROM org.app_user WHERE phone = '+9655XXXXXXX');
\set ON_ERROR_STOP 1
SET ROLE app_owner;
SELECT count(*) AS found FROM org.app_user WHERE phone = :'who' OR lower(email) = lower(:'who') \gset
\if :found
  INSERT INTO platform.admin (user_id, note)
  SELECT id, 'added by db/platform-admin.sql' FROM org.app_user WHERE phone = :'who' OR lower(email) = lower(:'who')
  ON CONFLICT (user_id) DO UPDATE SET revoked_at = NULL, added_at = now();
  SELECT 'platform admin: ' || coalesce(u.phone, '-') || ' / ' || coalesce(u.email, '-') AS result
  FROM platform.admin a JOIN org.app_user u ON u.id = a.user_id
  WHERE (u.phone = :'who' OR lower(u.email) = lower(:'who')) AND a.revoked_at IS NULL;
\else
  \echo 'no such user: they must sign in to the platform once first'
  SELECT 1/0 AS no_such_user;
\endif

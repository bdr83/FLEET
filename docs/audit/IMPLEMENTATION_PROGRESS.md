# IMPLEMENTATION_PROGRESS — سجل التنفيذ

| التاريخ | الدفعة | الفرع / PR | النتيجة |
|---|---|---|---|
| 2026-12-02 | Phase 0 + أمان A | `claude/project-thread-vgmz9z` (PR #39) | انظر أدناه |
| 2026-12-02 | أمان B: نطاق الفرع | `claude/branch-scope` | انظر أدناه |

## 2026-12-02 — Phase 0 + أمان A

**ما تغيّر**
- `db/migrations/0044_session_security.sql`: أعمدة `family_id`, `ended_at`, `end_reason`, `ip` على `org.session`، دالة `auth.end_user_sessions`، فهارس لسجل التدقيق. أعمدة وفهارس جديدة فقط، لا تعديل ولا حذف لبيانات قائمة.
- `apps/api/src/common/rate-limit.ts` + `RateLimitGuard` على مسارات الدخول العامة.
- `apps/api/src/http.ts`: `trust proxy` للشبكات الخاصة، رؤوس الأمان، إزالة `x-powered-by` (يُستدعى من `main.ts` ومن الاختبارات).
- `apps/api/src/auth/*`: `sid` في الـ access token، إدارة الأجهزة (`GET /v1/auth/sessions`, `DELETE /v1/auth/sessions/:id`, `POST /v1/auth/sessions/end-others`)، إنهاء الجلسات عند تغيير/استعادة كلمة المرور، كشف إعادة الاستخدام ينهي الـ access tokens فورًا، `@Perm('self')`.
- `apps/api/src/org/org.controller.ts`: `GET /v1/audit-log` بصفحات وفلاتر (متوافق: بلا معاملات يعيد آخر 200 كما كان، مع `next_cursor`).
- `apps/web`: تمرير IP و User-Agent من الـ BFF إلى الـ API؛ شاشة «الأجهزة المتصلة» في «حسابي»؛ سجل التدقيق ببحث وفلاتر و«عرض المزيد».
- `docs/audit/*`: وثائق Phase 0.

**الاختبارات**
| المجموعة | النتيجة |
|---|---|
| API jest (وحدات + e2e) | 475 PASS، 12 SKIP (توريد قبل 08:20 الكويت)، 0 FAIL. منها 13 اختبارًا جديدًا |
| `db/tests/run.sh` | 70/70 PASS على قاعدة جديدة (قبل 0044 وبعده) |
| متصفح: smoke (24 خطوة)، delivery (11)، internal (10)، concrete (9)، distribution (6) | PASS |
| متصفح: staffing | SKIP بالتصميم قبل 08:20 الكويت |
| typecheck API والويب، `next build` | PASS |

تغيير سلوك مقصود واحد في اختبار قديم: `p1.e2e` «refresh reuse» يتحقق الآن أن الـ access tokens تُرفض فورًا بعد كشف السرقة (كانت تبقى صالحة حتى 15 دقيقة).

**النشر والتراجع (لم يُنشر)**
- النشر: الترحيل يعمل تلقائيًا مع `deploy-runner.yml`. متغيرات اختيارية: `TRUST_PROXY` (الافتراضي مناسب لـ q8-nginx)، `RATE_LIMIT_<RULE>`.
- بعد النشر: الـ tokens القديمة بلا `sid` تبقى صالحة حتى تنتهي (15 دقيقة)، والـ refresh القديم يستمر ويحصل على عائلة جديدة. لا خروج جماعي للمستخدمين.
- التراجع: إعادة نشر الوسم السابق للصور يكفي؛ الأعمدة الجديدة لا تؤثر على الكود القديم. إن لزم حذفها:
  `DROP FUNCTION auth.end_user_sessions(uuid,uuid,text); ALTER TABLE org.session DROP COLUMN family_id, DROP COLUMN ended_at, DROP COLUMN end_reason, DROP COLUMN ip; DELETE FROM public.schema_migrations WHERE version='0044_session_security';`

**معروف ومتبقٍ** — انظر `DEVELOPMENT_ROADMAP.md` الدفعات 2 فما بعد. أهمها S7 (نطاق الفرع في القطاعات).

## 2026-12-02 — أمان B: نطاق الفرع (S7)

**ما تغيّر**
- `db/migrations/0045_branch_scope.sql`: دالة `core.branch_visible` وسياسة RLS تقييدية `branch_scope` (USING و WITH CHECK) على كل جدول فيه `branch_id`: `ops.task`, `fleet.asset`, `workforce.worker`, `ops.rental_agreement`. الصفوف بلا فرع تبقى ظاهرة (نفس قاعدة المهام والتقارير السابقة).
- `DbService.withTenant` يضبط `app.branch_ids` من نطاق العضوية في كل طلب.
- النتيجة: كل شاشة تمر عبر المهام أو المركبات أو العمال (ومنها شاشات القطاعات الـ 25) ترث القيد دون تعديل كل controller. وصفحة المهمة الواحدة `GET /v1/tasks/:id` التي لم تكن تفلتر بالفرع صارت مقيدة.

**الاختبارات**: `test/branch-scope.e2e.spec.ts` (5): 4 منها تفشل بدون القيد وتمر معه. API كاملًا 481 PASS، 12 SKIP. DB 70/70 على قاعدة جديدة. متصفح smoke/delivery/internal/distribution/concrete PASS.

**متبقٍ**: بيانات القطاعات غير المرتبطة بمهمة أو مركبة (مواقع العملاء، المسارات، قوائم الأصناف) على مستوى الكيان القانوني؛ والقطاعات تُنشئ مهامها بلا فرع (يُضبط لاحقًا من صفحة المهمة). حقل فرع في نماذج القطاعات = دفعة لاحقة.

**التراجع**: `DROP POLICY branch_scope ON ops.task; DROP POLICY branch_scope ON fleet.asset; DROP POLICY branch_scope ON workforce.worker; DROP POLICY branch_scope ON ops.rental_agreement; DROP FUNCTION core.branch_visible(uuid); DELETE FROM public.schema_migrations WHERE version='0045_branch_scope';`

## 2026-12-03 — أمان C: الهوية المؤسسية (S8)

**ما تغيّر**
- `db/migrations/0046_mfa_invitations.sql`: أعمدة `mfa_secret_enc`, `mfa_pending_enc`, `mfa_enabled_at`, `mfa_last_step`, `must_change_password` على `org.app_user`؛ جدولا `auth.recovery_code` و `org.invitation` (RLS بالشركة). جديد فقط، لا تعديل بيانات.
- `apps/api/src/auth/totp.ts` (RFC 6238 بلا مكتبات)، `mfa.service.ts`، مسارات `/v1/auth/mfa*` و `/v1/auth/invitations*`، `/v1/members/invitations`، حارس `password_change_required`.
- الويب: خطوة الرمز في الدخول والاستعادة، بطاقة «التحقق بخطوتين» مع QR، بطاقة الدعوات، صفحة `/invite`، شاشة تغيير كلمة المرور الإجبارية (اللوحة وبوابة العميل والموظف).
- تطبيق السائق: خطوة الرمز بعد الدخول.
- متغير اختياري `MFA_SECRET_KEY` (32 حرفًا أو أكثر، مُمرَّر في `deploy/docker-compose.yml`)؛ بدونه يُشتق المفتاح من `AUTH_JWT_SECRET`. **تغيير `AUTH_JWT_SECRET` لاحقًا دون ضبط `MFA_SECRET_KEY` يُبطل 2FA المفعّل** — يُنصح بضبط `MFA_SECRET_KEY` قبل النشر.

**الاختبارات**: API 507 PASS، 0 SKIP (منها `totp.spec` 9 و `identity.e2e` 5 جديدة). DB 70/70 على قاعدة جديدة (الترحيل مرتين). متصفح smoke(24)/delivery(11)/internal(10)/distribution(6)/concrete(9)/staffing(12) PASS، وتدفق 2FA + الدعوة + التغيير الإجباري في البوابة يدويًا PASS.

**متبقٍ**: التحقق من البريد وإرسال الدعوة بالبريد BLOCKED حتى SMTP؛ إلزام 2FA للمالك سياسةً؛ خطوة السائق NOT VERIFIED على جهاز.

**التراجع**: إعادة نشر الصور السابقة يكفي. لحذف الإضافات: `DROP TABLE org.invitation; DROP TABLE auth.recovery_code; ALTER TABLE org.app_user DROP COLUMN mfa_secret_enc, DROP COLUMN mfa_pending_enc, DROP COLUMN mfa_enabled_at, DROP COLUMN mfa_last_step, DROP COLUMN must_change_password; DELETE FROM public.schema_migrations WHERE version='0046_mfa_invitations';`

## 2026-12-03 — الدفعة 4: الحزم الجاهزة افتراضيًا

**ما تغيّر**
- `apps/api/src/common/packs.ts`: حقل `stage` لكل حزمة و `LAUNCH_PACKS`. `POST /v1/tenants` بلا `packs` يفعّل الخمس الجاهزة بدل الـ 27.
- الويب: مكوّن `components/pack-picker.tsx` مشترك بين إنشاء الشركة والإعدادات، بثلاث مجموعات: «جاهزة للتشغيل»، «تجريبية» بشارة، «تحتاج اعتمادًا قبل التشغيل الفعلي» بشارة حمراء. لا شيء محدد مسبقًا عند الإنشاء.
- إصلاح جانبي: تبويبات الإعدادات كانت توسّع الصفحة على الجوال (463px في شاشة 420px)؛ صارت تُمرَّر أفقيًا.
- لا ترحيل، ولا تغيير على الشركات القائمة. الحزم «المقيّدة» قابلة للتفعيل (الشارة تنبيه، لا منع)؛ منعها يحتاج قرارًا من صاحب المشروع.

**الاختبارات**: API 507/507 (اختبار `packs.e2e` معدّل لسلوك الافتراضي الجديد؛ `freight.e2e` و `branch-scope.e2e` صارت تطلب حزمها صراحة). متصفح smoke/delivery/internal/distribution/concrete/staffing PASS.

**التراجع**: إعادة نشر الصورة السابقة. لا بيانات للتراجع عنها.

## 2026-12-03 — الدفعة 5: Telematics 1

**ما تغيّر**
- `db/migrations/0047_telematics.sql`: `fleet.telematics_device` (IMEI فريد بين الأجهزة غير المستبعدة)، `fleet.device_installation` (قيود استبعاد: تركيب مفتوح واحد لكل جهاز، جهاز رئيسي واحد لكل مركبة)، `geo.telemetry_point` مقسّم يوميًا مع قسم احتياطي، `geo.vehicle_state`، دوال `fleet.telematics_key_lookup` و `fleet.telematics_imei_taken` (نعم/لا فقط) و `geo.maintain_telemetry_partitions`. جديد فقط.
- `apps/api/src/telematics/*`: إدارة الأجهزة والتركيب، الاستقبال `POST /v1/telematics/ingest`، `GET /v1/map/vehicles`، `GET /v1/assets/:id/telematics|track`. `MaintenanceService` يصون أقسام النقاط ويحذف ما تجاوز 90 يومًا.
- الويب: صفحة «أجهزة التتبع»، لوحة الجهاز في نافذة المركبة، طبقة المركبات ومسار 24 ساعة في الخريطة الحية.
- DB: 10 فحوص جديدة (22.x). API: `test/telematics.e2e.spec.ts` (7).

**الاختبارات**: API 514/514. DB 80/80 على قاعدة جديدة (الترحيل مرتين). متصفح smoke PASS، وتدفق الأجهزة كاملًا يدويًا (إضافة، مفتاح، تركيب، إرسال، الخريطة، لوحة المركبة) PASS.

**حدود**: الاستقبال الآن HTTP بمفتاح الجهاز (لبوابات المزوّدين والأجهزة التي تدعم HTTP). أجهزة Teltonika ترسل TCP ثنائيًا (Codec 8/8E) وتحتاج بوابة = الدفعة 6. لم يُجرَّب جهاز فعلي. لا حد طلبات على الاستقبال بعد (الأجهزة خلف NAT المشغّل تشترك في IP)؛ الحماية الحالية مفتاح لكل جهاز وحد 500 نقطة لكل طلب.

**التراجع**: إعادة نشر الصور السابقة يكفي (الجداول الجديدة لا يقرؤها الكود القديم). لحذفها: `DROP TABLE geo.vehicle_state, geo.telemetry_point, fleet.device_installation, fleet.telematics_device CASCADE; DROP FUNCTION fleet.telematics_key_lookup(text), fleet.telematics_imei_taken(text, uuid), geo.maintain_telemetry_partitions(int, int); DELETE FROM public.schema_migrations WHERE version='0047_telematics';`

## 2026-12-03 — الدفعة 6: بوابة Teltonika

**ما تغيّر**
- `apps/api/src/telematics/teltonika.ts`: فك Codec 8/8E، CRC-16/IBM، تحويل IO إلى النموذج الموحّد، ومُرمّز للمحاكاة.
- `teltonika-gateway.ts` + `src/gateway.ts`: خادم TCP منفصل يستخدم نفس `TelematicsService`، فكل قواعد الاستقبال (النافذة، التكرار، نسب النقطة للمركبة) واحدة للمسارين.
- `fleet.telematics_imei_lookup` (أُضيفت إلى 0047 لأنه لم يُنشر بعد).
- `deploy/docker-compose.yml`: خدمة `gateway` بملف تعريف `telematics` (لا تعمل افتراضيًا).
- `scripts/teltonika-sim.js`: محاكي جهاز للتحقق بعد النشر.

**الاختبارات**: `teltonika.spec` (6) بحزم Teltonika المنشورة، `teltonika-gateway.e2e` (4) بجلسات TCP على قاعدة حقيقية. API 524/524. تجربة يدوية: البوابة كعملية مستقلة + المحاكي (قبول وإقرار 3 سجلات، ورفض IMEI غير مسجّل).

**للتشغيل لاحقًا (يحتاج موافقة)**: إضافة `telematics` إلى `COMPOSE_PROFILES` على الخادم، وفتح المنفذ 5027/TCP في جدار الحماية (يفضّل مقيّدًا بعناوين المشغّل)، وضبط الجهاز على عنوان الخادم والمنفذ ببروتوكول TCP و Codec 8.

**التراجع**: إيقاف الخدمة (إزالة ملف التعريف). لا بيانات خاصة بها.

## 2026-12-06 — الدفعة 13: التشغيل (النسخ، تجربة الاستعادة، المراقبة، staging)

**ما تغيّر**
- `deploy/backup.sh`: تشفير اختياري (AES-256/PBKDF2)، وبصمة sha256، ورفض النسخة الفارغة أو المقطوعة، ورفع خارج الخادم إلى تخزين متوافق مع S3 للنسخ المشفرة فقط. `restore.sh` يقبل `.enc` ويتحقق من المفتاح قبل حذف أي شيء.
- `db/restore-check.sh` (15 فحصًا، ويرفض قاعدة غير فارغة) و`deploy/restore-drill.sh` (حاوية مؤقتة `--network none`) وworkflow ‏`restore-drill` (يدوي). خطوة جديدة في CI.
- API: `common/observability.ts` (X-Request-Id، عدّادات Prometheus بنمط المسار، آخر تشغيل للمهام)، `common/error-report.ts` (سطر JSON، وSentry envelope عند ضبط `SENTRY_DSN`، مع حذف الأرقام والبريد)، `/health/ready`، `/v1/metrics` (`METRICS_TOKEN`)، `/v1/platform/system`.
- الويب: تبويب «حالة النظام» في لوحة المنصة.
- staging: خيار `target` في deploy-runner، و`EDGE_PREFIX` لأسماء الشبكة وكتل nginx والشهادة. إصلاح: سطر cron لكل بيئة.

**الاختبارات**: `observability.spec` (3)، `observability.e2e` (3)، وفحص جديد في `platform.e2e`. API كامل 92 ملفًا، 0 FAIL. DB 129/129. تجربة الاستعادة محليًا: نسخة مشفرة 6 MB ← حاوية بلا شبكة ← PASS في 4 ثوانٍ. backup.sh مع التشفير والرفع إلى خادم S3 محلي PASS، ورفض رفع النسخة غير المشفرة PASS. awk كتل nginx: كتلة staging لا تمس كتلة الإنتاج. متصفح `platform.mjs` (10) و`platform_en.mjs` و`smoke` PASS.

**BLOCKED**: حساب تخزين خارجي، DSN لـ Sentry/GlitchTip، سجلّا DNS لـ staging. **NOT VERIFIED**: كل ما سبق على الخادم الفعلي (لا نشر دون موافقة).

**التراجع**: إعادة نشر الصور السابقة. لا ترحيل في هذه الدفعة. المتغيرات الجديدة كلها اختيارية وفارغة افتراضيًا، فالسلوك لا يتغير حتى تُضبط.

## 2026-12-06 — الدفعة 12: SaaS (الخطط والحدود وفترات السماح ولوحة مالك المنصة)

**ما تغيّر**
- `db/migrations/0055_platform_plans.sql`: مخطط `platform` بجداول `plan` و`subscription` (RLS) و`admin` و`event` (RLS، إضافة فقط). الحدود (مركبات، سائقون، مستخدمون، مهام شهريًا، حزم) تُفحص بمشغلات قاعدة البيانات عند الإضافة مع قفل لكل شركة. تغيير حالة الشركة أو اشتراكها من دور التطبيق مرفوض إلا من لوحة المالك أو المهمة الدورية. الشركات القائمة على خطة `pilot` مخفية بلا حدود ولا تواريخ.
- `apps/api/src/platform/*`: `PlatformGuard` (مشرف من القاعدة فقط، يُفحص كل طلب)، `PlatformController`، `SubscriptionService` (كل ساعة: تجربة أو فترة مدفوعة انتهت ← `past_due` بسماح الخطة؛ سماح انتهى ← `suspended`). `common/db-error.filter.ts` يحوّل رفض الحد إلى 402. `GET /v1/subscription` و`subscription`/`platform_admin` في `/v1/me`.
- الويب: تبويب «الاشتراك» في الإعدادات، لافتة فترة السماح وآخر أسبوع من التجربة، صفحة «لوحة المنصة» (الشركات، الخطط والحدود، سجل المنصة) مع تسجيل دفعة يدوية.
- `db/platform-admin.sql` لإضافة مشرف المنصة.

**الاختبارات**: `platform.e2e` (7). API كامل 90 ملفًا، 588 PASS، 12 SKIP، 0 FAIL. DB 129/129 على قاعدة جديدة والترحيل مرتين (8 فحوص جديدة 30.x). متصفح `platform.mjs` (9) و`platform_en.mjs` (0 نص عربي متبقٍّ) و`english.mjs` و`smoke` (24) و`batch10` (13) و`packs` PASS.

**حدود**: الدفع الإلكتروني للاشتراكات BLOCKED (لا بوابة دفع)، فالدفعات يدوية. لا إشعار بريد/SMS قبل انتهاء التجربة (المزوّدون BLOCKED). الأسعار فارغة حتى يحددها المالك. حدود الخطط الافتراضية (أساسية 10/15/5/2000، احترافية 50/75/20) قيم مبدئية يغيّرها المالك.

**التراجع**: إعادة نشر الصور السابقة. لحذف الإضافات: `DROP TRIGGER tenant_subscribe ON org.tenant; DROP TRIGGER plan_packs ON org.tenant; DROP TRIGGER tenant_status_guard ON org.tenant; DROP TRIGGER plan_limit ON fleet.asset; DROP TRIGGER plan_limit ON workforce.worker; DROP TRIGGER plan_limit ON org.membership; DROP TRIGGER plan_limit ON ops.task; DROP TRIGGER plan_limit_reactivate ON fleet.asset; DROP TRIGGER plan_limit_reactivate ON workforce.worker; DROP SCHEMA platform CASCADE; DELETE FROM public.schema_migrations WHERE version='0055_platform_plans';`

## 2026-12-05 — الدفعة 11: الواجهة الإنجليزية (الويب وتطبيق السائق)

**ما تغيّر** (بلا تغيير في API أو قاعدة البيانات)
- الويب: `lib/i18n.ts` يحدد اللغة من ملف تعريف `fp_lang`، ويحتوي الترجمة بالجملة كاملة ثم بالمقاطع ثم كلمة بكلمة. `components/translator.tsx` يترجم النصوص والسمات أثناء العرض، ومعه زر التبديل. `app/layout.tsx` يضبط `lang` و`dir` من الخادم. القاموس `lib/i18n/en.json` مفتاحه النص العربي.
- تطبيق السائق: `lib/core/i18n.dart` فيه اللغة والترجمة بالخوارزمية نفسها. `lib/ui/material.dart` يوفّر `Text` و`InputDecoration` يترجمان عند البناء، والشاشات تستورده بدل material_ui. زر التبديل في شاشة الدخول وفي قائمة المهام، والاختيار محفوظ على الجهاز.
- اختيار التصميم: العربية تبقى المصدر، والقاموس واحد للويب والتطبيق، فلم نعدّل 6,600 موضع في الشاشات. النص الذي لا ترجمة له يبقى عربيًا ولا ينكسر شيء. يُسجَّل في `window.__i18nMissing` في الويب.

**الاختبارات**
- `e2e/english.mjs`: 21 صفحة رئيسية بالإنجليزية، وما بقي بالعربية على الشاشة 0 (عدا بيانات أدخلها المستخدم مثل اسم الشركة). نجح.
- `e2e/batch10.mjs` و `smoke.mjs` بالعربية: نجحا.
- Flutter: `flutter analyze` بلا ملاحظات، و`flutter test` نجحت كل الاختبارات الـ49، ومنها `i18n_test` و`language_test`.
- `driver_web.mjs` بالعربية (9 خطوات) و`driver_english.mjs` نجحا على نسخة الويب من التطبيق.

**حدود**
- لم تُفحص بالمتصفح بالإنجليزية الصفحات التجريبية للقطاعات غير الخمسة، رغم أن نصوصها في القاموس (NOT VERIFIED).
- رسائل الخطأ التي يرسلها الخادم بالإنجليزية تظهر كما هي في الواجهة العربية (كان هذا السلوك قبل الدفعة).
- التواريخ بالأرقام في اللغتين.
- الترجمة آلية الصياغة من فريق التطوير، وتحتاج مراجعة لغوية قبل عرضها على عملاء ناطقين بالإنجليزية.
- التطبيق لم يُجرَّب على جهاز فعلي بالإنجليزية.

**التراجع**: إعادة نشر صور الويب والتطبيق السابقة. لا بيانات.

## 2026-12-05 — الدفعة 10b: شاشات الويب للدفعة 10

**ما تغيّر** (ويب فقط، بلا تغيير في API أو قاعدة البيانات)
- `components/settlements.tsx`: تبويب «كشوف التجّار» في الذمم، وكشوف التاجر المعتمدة في البوابة.
- `components/keys.tsx`: تبويبا «المفاتيح» و«كشف التحميل الشهري» في الإدارة الداخلية؛ حقل الميزانية الشهرية للإدارات (إضافة وتعديل)؛ المفاتيح المتأخرة في الاستثناءات.
- `components/batches.tsx`: تبويب «الدفعات والصلاحية» في التوزيع (إضافة، المتبقي، تتبّع، سحب)؛ عمودا تتبع الدفعات وأقل صلاحية في الأصناف؛ اختيار الدفعة عند تخطيط المسار (الدفعات السارية بصلاحية تكفي حد الصنف فقط)؛ الدفعات المسحوبة على مسارات والدفعات القريبة من الانتهاء في الاستثناءات.
- التوريد: تبويب «أفق الورديات».
- الخرسانة: حالة اعتماد الثوابت، ومقترحات الثوابت (اقتراح بسبب، اعتماد أو رفض للخبير، سحب). الحفظ المباشر يختفي بعد الاعتماد.

**الاختبارات**: `e2e/batch10.mjs` في المتصفح (13 خطوة) PASS؛ وفحوص المتصفح القديمة للتوزيع (6) والإدارة الداخلية (10) والخرسانة (9) والتوريد (12) PASS. `tsc` و `next build` PASS.

**حدود**: كشف التسوية المعتمد لا يُلغى من الواجهة (كما في الدفعة 10). أقل صلاحية للصنف تُضبط عند الإضافة فقط من الشاشة (التعديل عبر API).

**التراجع**: إعادة نشر صورة الويب السابقة. لا بيانات.

## 2026-12-03 — الدفعة 10: القطاعات الخمسة (1، 14، 20، 21، 29)

**ما تغيّر**
- القطاع 1: `db/migrations/0051_merchant_settlement.sql` (`billing.merchant_settlement` وأسطرها ومقاصّتها؛ فهرس جزئي يمنع دخول تحصيل COD كشفين؛ قيد مركّب جديد على `billing.cod_collection` بلا تغيير بيانات). `billing/settlements.controller.ts`، و`recordPayment` صار دالة مشتركة في `payments.controller.ts` (السلوك نفسه). بوابة العميل: `GET /portal/settlements`.
- القطاع 21: `0052_keys_chargeback.sql` (`ops.key_set`، `ops.key_movement` إضافة فقط، `ops.department.monthly_budget`، `ops.department_chargeback` مع مشغّل يقفل المعتمد). `sectors/internal/office.controller.ts`؛ إرجاع المركبة يعيد مفاتيح الرحلة تلقائيًا؛ حساب التكلفة صار دالة مشتركة `departmentCosts`.
- القطاع 29: `0053_dist_batches.sql` (`ops.dist_batch`، أعمدة `track_batches` و`min_shelf_days` على الأصناف، مشغّل يمنع إلغاء الاستدعاء). تخطيط المسار يرفض المنتهي والمستدعى والأقصر من حد الصنف. **تغيير سلوك**: صنف تاريخ صلاحيته قبل يوم المسار يُرفض الآن (عُدّل اختبار coldchain ليستخدم تاريخًا صالحًا).
- القطاع 14: `0054_horizon_constants.sql` (دالة `ops.staffing_horizon_tenants`)، `staffing-horizon.service.ts` يمدّد الأفق كل 6 ساعات (يحترم `MAINTENANCE_DISABLED`)، `GET /staffing/horizon`. توليد المناوبات صار دالة مشتركة `generateShifts`.
- القطاع 20: في 0054 جدول `ops.settings_proposal` ودور `expert` وأعمدة الاعتماد على `ops.concrete_settings`؛ `sectors/concrete/constants.controller.ts`. صلاحية جديدة `constants:approve`. لم تُضبط أي قيمة جديدة.

**الاختبارات**: `settlements.e2e` (9)، `internal-office.e2e` (7)، `dist-batches.e2e` (6) + وحدتان في `distribution.spec`، `staffing-horizon.e2e` (3)، `concrete-constants.e2e` (5). API 593/593. DB 121/121 على قاعدة جديدة والترحيل مرتين.

**حدود**: هذه الدفعة API وقاعدة بيانات واختبارات؛ الشاشات في الدفعة 10b. كشف التسوية المعتمد لا يُلغى من الواجهة (يحتاج قيد عكسي يدوي). قيم ثوابت الخرسانة ما زالت [تخمين] حتى يعتمدها خبير.

**التراجع**: إعادة نشر الصور السابقة. لحذف الإضافات:
`DROP TABLE ops.settings_proposal CASCADE; ALTER TABLE ops.concrete_settings DROP COLUMN approved_by, DROP COLUMN approved_at, DROP COLUMN expert_name, DROP COLUMN proposal_id; DELETE FROM org.role WHERE id='00000000-0000-4000-8000-000000000009'; DROP FUNCTION ops.staffing_horizon_tenants();`
`DROP TABLE ops.dist_batch; DROP FUNCTION ops.dist_batch_recall_final(); ALTER TABLE ops.dist_product DROP COLUMN track_batches, DROP COLUMN min_shelf_days;`
`DROP TABLE ops.department_chargeback, ops.key_movement, ops.key_set; DROP FUNCTION ops.chargeback_locked(); ALTER TABLE ops.department DROP COLUMN monthly_budget;`
`DROP TABLE billing.merchant_settlement_offset, billing.merchant_settlement_line, billing.merchant_settlement; ALTER TABLE billing.cod_collection DROP CONSTRAINT cod_collection_tenant_id_key;`
`DELETE FROM public.schema_migrations WHERE version IN ('0051_merchant_settlement','0052_keys_chargeback','0053_dist_batches','0054_horizon_constants');`
(القيود المحاسبية التي نشرتها كشوف التسوية تبقى في الدفتر؛ تُعكس بقيود عكسية لا بالحذف.)

## 2026-12-03 — الدفعة 9: الفحص قبل الرحلة والصيانة التصحيحية

**ما تغيّر**
- `db/migrations/0050_inspections_defects.sql`: `maint.fleet_settings`، `maint.inspection_template`، `maint.inspection` (لا تعديل إلا أعمدة المراجعة)، `maint.defect`، ومشغّلان: العيب الحرج المفتوح يوقف المركبة، ولا شيء يعيدها وهو مفتوح. لا حذف على `app_rw`.
- `apps/api/src/maint/inspection.ts` (القائمة الأساسية والتقييم)، `inspections.controller.ts`، `openWorkOrder` و `returnToService` مشتركان في `maintenance.controller.ts`؛ إغلاق أمر العمل يجعل العيوب «بانتظار فحص الجودة» وإلغاؤه يعيدها للتقييم؛ بدء الوردية يتحقق من الفحص الإلزامي.
- الويب: تبويبا «العيوب والإصلاح» و«الفحوصات» في الصيانة، وعدد العيوب وآخر فحص في ملف المركبة.
- تطبيق السائق: شاشة فحص ما قبل الرحلة عند بدء الوردية إذا كانت الشركة تشترطه.

**الاختبارات**: `inspection.spec` (5)، `inspections.e2e` (7)، اختبار Dart للنموذج. API 562/562. DB 101/101 على قاعدة جديدة. المتصفح PASS. تدفق الفحص + العيب + الاعتماد + فحص الجودة يدويًا PASS.

**حدود**: لم يُجرَّب التطبيق على جهاز (CI يشغّل flutter analyze/test). صور الأضرار في التطبيق لاحقًا. الورش وحدود الاعتماد وقطع الغيار لاحقًا.

**التراجع**: إعادة نشر الصور السابقة. لحذف الإضافات: `DROP TRIGGER asset_release_guard ON fleet.asset; DROP FUNCTION fleet.asset_release_guard(); DROP TABLE maint.defect, maint.inspection, maint.inspection_template, maint.fleet_settings; DROP FUNCTION maint.defect_holds_vehicle(); DELETE FROM public.schema_migrations WHERE version='0050_inspections_defects';`

## 2026-12-03 — الدفعة 8: الملف الرقمي للمركبة

**ما تغيّر**
- `db/migrations/0049_vehicle_profile.sql`: أعمدة جديدة على `fleet.asset` (كلها اختيارية أو بقيمة افتراضية)، `fleet.asset_lifecycle`، `fleet.asset_contract`، `fleet.contract_payment` (مفتاح القسط يمنع الدفع مرتين). لا حذف على `app_rw`.
- `apps/api/src/fleet/lifecycle.ts` (الإهلاك وجدول الأقساط)، `vehicle-profile.controller.ts`، حقول جديدة في `assets.controller.ts`.
- الويب: نافذة المركبة بتبويبات (نظرة عامة، البيانات، التتبع والرحلات، الوثائق، الملكية والتمويل، السجل).

**الاختبارات**: `lifecycle.spec` (6)، `vehicle-profile.e2e` (7). API 550/550. DB 95/95 على قاعدة جديدة والترحيل مرتين. `next build` PASS. تدفق البيانات + الملكية + عقد + دفع قسط + السجل يدويًا PASS.

**حدود**: صور المركبة والحوادث والمخالفات لم تُبنَ. التخلص لا يُلغى من الشاشة. العملة لكل سجل، بلا تحويل.

**التراجع**: إعادة نشر الصور السابقة. لحذف الإضافات: `DROP TABLE fleet.contract_payment, fleet.asset_contract, fleet.asset_lifecycle; ALTER TABLE fleet.asset DROP COLUMN chassis_no, DROP COLUMN color, DROP COLUMN fuel_type, DROP COLUMN ownership_type, DROP COLUMN department, DROP COLUMN payload_kg, DROP COLUMN engine_hours, DROP COLUMN refrigerated, DROP COLUMN default_worker_id; DELETE FROM public.schema_migrations WHERE version='0049_vehicle_profile';`

## 2026-12-03 — الدفعة 7: الرحلات والمناطق والتنبيهات

**ما تغيّر**
- `db/migrations/0048_geofences_alerts.sql`: `fleet.geofence`، `fleet.alert_rule`، `fleet.alert` (فريد على القاعدة + المركبة + الوقت)، `geo.vehicle_zone`، دالة `fleet.offline_rule_tenants`. جداول الأجهزة والتنبيهات تمنع الحذف على `app_rw` (عُدّل 0047 أيضًا قبل نشره).
- `apps/api/src/telematics/trips.ts` (كشف الرحلات)، `alerts.service.ts` (التقييم عند الاستقبال + فحص الانقطاع كل 5 دقائق)، `alerts.controller.ts`.
- الويب: «تنبيهات المركبات» بثلاثة تبويبات، ورحلات اليوم في نافذة المركبة.

**الاختبارات**: `trips.spec` (5)، `alerts.e2e` (8). API 537/537. DB 88/88 على قاعدة جديدة. smoke PASS. تدفق المنطقة + القواعد + التنبيهات + المراجعة + الرحلات يدويًا PASS.

**حدود**: التنبيهات تظهر في الشاشة فقط؛ الإرسال بالبريد/SMS/push ينتظر المزوّدين. المناطق تُدخل بالإحداثيات (الرسم على الخريطة لاحقًا مع مزوّد الخرائط). الخريطة ما زالت polling (SSE لاحقًا). المكوث في المنطقة غير مدعوم بعد.

**التراجع**: إعادة نشر الصور السابقة. لحذف الجداول: `DROP TABLE geo.vehicle_zone, fleet.alert, fleet.alert_rule, fleet.geofence; DROP FUNCTION fleet.offline_rule_tenants(); DELETE FROM public.schema_migrations WHERE version='0048_geofences_alerts';`

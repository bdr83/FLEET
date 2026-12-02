# IMPLEMENTATION_PROGRESS — سجل التنفيذ

| التاريخ | الدفعة | الفرع / PR | النتيجة |
|---|---|---|---|
| 2026-12-02 | Phase 0 + أمان A | `claude/project-thread-vgmz9z` | انظر أدناه |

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

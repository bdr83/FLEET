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

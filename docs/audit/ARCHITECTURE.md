# ARCHITECTURE — المعمارية الحالية والمستهدفة

> وثيقة حيّة، 2026-12-02. القاعدة: نحافظ على المكدّس الحالي (NestJS, PostgreSQL/PostGIS, Next.js, Flutter) ولا نضيف بنية إلا لحاجة مقاسة.

## 1. الصورة الحالية

```
 المتصفح ──https──► q8-nginx (مشترك) ──► web (Next.js BFF, :3101) ──http داخلي──► api (NestJS, :3100) ──► PostgreSQL 16 + PostGIS
 تطبيق السائق ─https─► q8-nginx ───────────────────────────────────────────────►  api
                                                                                  └─ MaintenanceService (أقسام المواقع، حذف 90 يومًا)
```

- **BFF:** المتصفح لا يحمل tokens. الويب يحفظ access/refresh في cookies `httpOnly; SameSite=Lax` ويشترط header CSRF على كل طلب، ويمرر الآن IP المستخدم و User-Agent إلى الـ API.
- **الـ API:** controllers رفيعة تكتب SQL مباشرة عبر `DbService.withTenant()`. لا ORM. التحقق من المدخلات في `common/validate.ts`. كل route محمي ملزم بـ `@Perm`.
- **القاعدة:** مخططات حسب المجال: `org` (الهوية والمؤسسة)، `ops` (المهام والقطاعات)، `geo` (المواقع)، `shift`، `workforce`، `fleet`، `crm`، `billing` (الدفتر للإضافة فقط)، `maint`، `core` (التدقيق)، `auth`.
- **الأدوار في القاعدة:** `app_owner` (يملك الجداول، migrations فقط)، `app_rw` (التطبيق، بلا BYPASSRLS)، `app_auth` (يملك دوال `auth.*` العابرة للشركات فقط).

## 2. الأمان (بعد هذا الفرع)

| الطبقة | الآلية |
|---|---|
| عزل الشركات | RLS + FORCE على كل جدول، `SET LOCAL app.tenant_id`، مفاتيح مركّبة |
| الهوية | scrypt، قفل الحساب، OTP مجزّأ مع pepper |
| الجلسات | JWT 15 د يحمل `sid` (عائلة الجلسة = جهاز)، refresh مُدوّر، كشف إعادة الاستخدام، `ended_at` يُفحص في AuthGuard فيصبح الإلغاء فوريًا |
| حد الطلبات | `RateLimitGuard` لكل IP ولكل حساب، قابل للضبط بـ `RATE_LIMIT_<RULE>` |
| عنوان العميل | `trust proxy` للشبكات الخاصة فقط (`loopback, linklocal, uniquelocal`)، فيُقرأ أقصى يمين عنوان عام في X-Forwarded-For |
| الرؤوس | nosniff, DENY, no-referrer, CSP `default-src 'none'`, HSTS خلف https |

**لماذا `sid` عائلة لا جلسة:** التدوير ينشئ صفًا جديدًا مع كل refresh. لو رُبط الـ access token بالصف، لرُفضت الطلبات المتزامنة أثناء التدوير ثم أعاد الـ BFF استخدام refresh قديم، فيظنه سرقة ويُخرج المستخدم. العائلة تبقى ثابتة عبر التدويرات، ولا تنتهي إلا بفعل مقصود.

## 3. المعمارية المستهدفة للـ Telematics (Phase 2)

```
 أجهزة Teltonika (TCP Codec 8/8E) ──► ingest-gateway (عملية مستقلة) ─┐
 Tracksolid/Jimi OpenAPI (poll/push) ─► adapter workers ─────────────┼─► telemetry_raw (idempotent: device_id + recorded_at + seq)
 تطبيق السائق (HTTP batch) ─────────► api /driver/locations ────────┘            │
                                                                         normalizer ▼
                                                     geo.telemetry (مقسّم يوميًا/شهريًا، قيم NULL عند الغياب، source لكل قيمة)
                                                                                   │
                                trips/stops detector · geofence evaluator · alert rules engine · last_state (لكل مركبة)
                                                                                   │
                                                              SSE /v1/live (مع fallback إلى polling الحالي)
```

قرارات:
- **فصل الاستقبال عن المعاملات:** بوابة TCP في حاوية مستقلة تكتب دفعات، حتى لا يؤثر ضغط الأجهزة على زمن استجابة اللوحة.
- **PostgreSQL أولًا:** التقسيم الحالي يكفي للتجربة. هدف التحميل المقترح 10,000 مركبة كل 30 ثانية ≈ 333 نقطة/ث ≈ 28.8 مليون صف/يوم: يحتاج تقسيمًا يوميًا وCOPY بالدفعات وقياسًا فعليًا قبل اعتماد TimescaleDB. لا يُعتبر هذا رقمًا مدعومًا حتى يُقاس.
- **المصدر المفضل:** سياسة لكل مركبة (جهاز ثم هاتف) مع منع ازدواج الرحلات بقاعدة: الرحلة تُبنى من مصدر واحد في كل فترة.
- **الخصوصية:** تتبع الهاتف مربوط بالوردية (موجود)، وتتبع جهاز المركبة مستقل عنه ومربوط بسياسة الأصل.

## 4. التوسع اللاحق (عند الحاجة المقاسة فقط)

| المكوّن | متى |
|---|---|
| Redis | عند تشغيل أكثر من نسخة API (حد الطلبات، SSE fan-out) |
| طابور مهام (pg-boss أولًا لأنه على PostgreSQL نفسه) | التقارير غير المتزامنة، الرسائل، webhooks |
| Object storage (S3-compatible في منطقة الخليج) | عند تجاوز الصور ~10GB أو إضافة الفيديو |
| فصل قاعدة القراءة | عند تأثر اللوحة بالتقارير |

## 5. نقاط دين تقني معروفة

1. `Asia/Kuwait` مثبّت في 23 ملفًا؛ يجب أن يُقرأ من `legal_entity.timezone`.
2. نطاق الفرع يُطبّق يدويًا في كل controller؛ يحتاج helper موحّد + اختبار يمر على كل routes.
3. التدقيق يُكتب يدويًا؛ يحتاج تغطية في القطاعات.
4. الملفات داخل القاعدة.
5. كل الحزم تُفعّل افتراضيًا عند إنشاء شركة؛ يجب ألا تُفعّل إلا الحزم الجاهزة تجاريًا.

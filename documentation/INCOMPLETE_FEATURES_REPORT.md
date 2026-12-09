# تقرير الوظائف غير المكتملة والمشكلات · Incomplete features and issues report

> الكود: `main` عند `34388ad` · التاريخ: 2026-12-09 · المصدر: تشغيل المنصة محليًا، اختبارات المتصفح، وقراءة الكود وملفات `docs/audit/`.
> Code: `main` at `34388ad` · Date: 2026-12-09 · Source: running the platform locally, browser tests, and reading the code and `docs/audit/`.

## 1. محجوب بتبعية خارجية · Blocked by an external dependency ⛔

| # | الوظيفة | Feature | الحالة · Status | ما يلزم · What it needs |
|---|---|---|---|---|
| B-1 | الدخول برقم الجوال (رمز OTP) | Phone sign-in (OTP) | موجود ومختبر، مخفي على الموقع، الخادم يرد 503 · Built and tested, hidden on the site, API answers 503 | مزوّد SMS كويتي · A Kuwaiti SMS provider |
| B-2 | استعادة كلمة المرور ودعوات البريد | Password reset and email invitations | يعمل إذا ضُبط SMTP؛ غير مضبوط في الإنتاج. البديل سير العمل `set-password` · Works when SMTP is set; not set in production. Workaround: `set-password` workflow | إعداد بريد إرسال · Outgoing email (SMTP) settings |
| B-3 | بوابة دفع الاشتراكات | Subscription payment gateway | الدفعات تُسجّل يدويًا من لوحة المنصة · Payments are recorded by hand in the platform panel | اختيار بوابة دفع وعقد · Pick and contract a gateway |
| B-4 | الإشعارات (SMS، إشعارات الجوال، واتساب) | Notifications (SMS, push, WhatsApp) | غير موجودة؛ تنبيهات المركبات داخل المنصة فقط · None; vehicle alerts are in-platform only | مزوّد رسائل وFirebase لإشعارات الجوال · SMS provider and Firebase for push |
| B-5 | بلاط الخرائط | Map tiles | الخلفية من خادم عام؛ رمادية في بيئة التصوير · Public tile server; grey in the capture environment | مزوّد خرائط مرخص للاستخدام التجاري · Licensed tile provider for commercial use |
| B-6 | أجهزة GPS: بوابة Teltonika TCP | GPS devices: Teltonika TCP gateway | مبنية، معطلة افتراضيًا، لم تُجرّب بجهاز حقيقي · Built, off by default, not tried with a real device | موافقة على فتح المنفذ 5027 وجهاز للتجربة · Approval to open port 5027 and a test device |
| B-7 | تكامل Tracksolid | Tracksolid integration | غير مبني · Not built | مفاتيح API من المزوّد · Provider API keys |
| B-8 | تقارير الأخطاء (Sentry) | Error reporting (Sentry) | مكتوبة، تعمل عند ضبط `SENTRY_DSN` · Written, active once `SENTRY_DSN` is set | حساب Sentry · A Sentry account |

## 2. غير مكتمل أو غير موجود · Incomplete or missing

| # | الوظيفة | Feature | التفاصيل · Details |
|---|---|---|---|
| I-1 | قناة دعم داخل المنصة | In-app support channel | لا رقم ولا بريد ولا محادثة؛ رسالة حد الخطة تقول «تواصل مع إدارة المنصة» بلا وسيلة · No phone, email or chat; the plan-limit message says "contact the platform administration" with no method |
| I-2 | أدوار مخصصة | Custom roles | الأدوار التسعة ثابتة في قاعدة البيانات · The nine roles are fixed in the database |
| I-3 | تصدير التقارير PDF | PDF export of reports | CSV فقط؛ الفاتورة تُطبع من المتصفح · CSV only; invoices print from the browser |
| I-4 | محادثة سائق ↔ مكتب | Driver ↔ office chat | غير موجودة (مقترحة في خطة تحديث التطبيق P3) · Missing (proposed in the app upgrade plan, P3) |
| I-5 | خريطة داخل تطبيق السائق | In-app map in the driver app | زر «الملاحة» يفتح خرائط Google فقط (مقترح P2) · "Navigate" opens Google Maps only (proposed P2) |
| I-6 | التوقيع وقراءة الباركود في كل الأنشطة | Signature and barcode in all activities | التوقيع في الخرسانة فقط، ولا باركود (مقترح P3) · Signature only in concrete, no barcode (proposed P3) |
| I-7 | تصميم التطبيق الجديد | New app design | طلب الدمج 46 مفتوح ولم يُدمج · PR 46 open, not merged |
| I-8 | الأنشطة «المقيّدة» | "Restricted" activities | النقل المدرسي، الصهاريج، النفط والغاز، الرافعات: مُعلَّمة فقط، غير محجوبة؛ تحتاج اعتمادات تنظيمية · School, tankers, oil and gas, cranes: labelled only, not blocked; need regulatory approvals |
| I-9 | ثوابت الخرسانة | Concrete constants | لا قيم معتمدة؛ تنتظر اعتماد «الخبير الفني» · No approved values; awaiting a "technical expert" |
| I-10 | الأنشطة 15 و28 و30 | Activities 15, 28 and 30 | مستبعدة لأسباب قانونية، غير مبنية · Excluded for legal reasons, not built |
| I-11 | دليل الحسابات ونسبة الضريبة | Chart of accounts and tax rate | دليل الحسابات تقديري، والضريبة 0 افتراضيًا · The chart of accounts is a draft and tax defaults to 0 |
| I-12 | تبديل الشركة دون خروج | Switch company without signing out | يلزم الخروج والدخول · Requires sign-out and sign-in |

## 3. مشكلات ظهرت أثناء التوثيق · Issues found while documenting

| # | المشكلة | Issue | الأثر · Impact | الإصلاح المقترح · Suggested fix |
|---|---|---|---|---|
| D-1 | خطأ React رقم 418 (عدم تطابق نص الخادم والمتصفح) في الواجهة الإنجليزية لكل شاشات الأنشطة W-031 إلى W-057 | React error #418 (server/client text mismatch) in the English UI on all activity screens W-031 to W-057 | الصفحة تعمل؛ خطأ في وحدة التحكم وإعادة رسم كاملة · Page works; console error and a full client re-render | ترجمة النص في الخادم والمتصفح بنفس القاموس قبل الرسم · Translate with the same dictionary on server and client before render |
| D-2 | ترجمة جزء من اسم الشركة في التطبيق بالإنجليزية («عرض: Driver supply») | Part of the company name translated in the English app ("عرض: Driver supply") | أسماء بيانات مشوّهة · Distorted data names | عرض أسماء الشركات بـ `DataText` في شاشة اختيار الشركة · Use `DataText` for company names in the picker |
| D-3 | اختبار `driver_service` غير ثابت (نجح 1 من 3) | `driver_service` test is flaky (1 of 3 passed) | السلوك صحيح، الاختبار يقرأ مبكرًا · Behaviour correct, test reads too early | انتظار حالة الزيارة في الاختبار · Wait for the visit status in the test |
| D-4 | اختبار `platform` الخطوة 10 يفشل مع `MAINTENANCE_DISABLED=1` | `platform` test step 10 fails with `MAINTENANCE_DISABLED=1` | بيئي، غير متحقق · Environmental, unverified | تخطي الخطوة عند تعطيل المهام الدورية أو تشغيلها في الاختبار · Skip the step when jobs are off, or run them in the test |
| D-5 | صفحة الموظف تعرض «لم تُحدَّد إدارتك بعد» عندما لا يُربط الحساب بإدارة | Employee page shows "Your department is not set yet" when the account has no department | متوقع، لكن لا يوجد طريق للموظف لطلب الربط · Expected, but the employee has no way to request linking | زر لإرسال طلب الربط للمكتب · A button to ask the office to link |
| D-6 | اختبار `staffing` يتخطى قبل 8:20 صباحًا بتوقيت الكويت | `staffing` test skips before 08:20 Kuwait time | نتيجة الاختبار تعتمد على الوقت · Test result depends on clock | تثبيت الوقت في الاختبار · Freeze the clock in the test |

## 4. غير متحقق في هذه الجولة · Not verified in this round ⚠️

- تطبيق السائق على iPhone وAndroid حقيقيين (الصور من نسخة الويب لنفس الكود) · The driver app on real iPhone and Android (images from the web build of the same code).
- شاشات التطبيق لـ 14 نشاطًا · App screens for 14 activities (see chapter 5.4).
- فحص ما قبل الرحلة والتحقق بخطوتين في التطبيق، والتحقق بخطوتين في الويب عبر المتصفح · Pre-trip inspection and two-step verification in the app, and two-step verification on the web through the browser.
- العمل دون اتصال بانقطاع حقيقي (اختبارات الوحدة فقط) · Offline work with a real network loss (unit tests only).
- جدول المهام الدورية في «حالة النظام» · The background jobs table in "System status".
- الموقع الفعلي `app.q8hub.com` لم يُستخدم للتوثيق؛ كل الصور من بيئة محلية بنفس الكود · The live site was not used; all images come from a local environment running the same code.

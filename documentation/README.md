# دليل استخدام Q8HUB · Q8HUB user guide

دليل مصوّر شامل ووثائق وظيفية للمنصة (لوحة المكتب، تطبيق السائق، بوابة العميل، صفحة الموظف، صفحة التتبع، لوحة المنصة)، مبني من تشغيل الكود الفعلي بلقطات حقيقية.
A complete illustrated user guide and functional documentation of the platform, built from running the actual code, with real screenshots.

| | |
|---|---|
| إصدار التطبيق · App version | 0.1.0 (API 0.1.0 · Web 0.1.0 · Driver app 0.1.0+1) |
| إصدار الدليل · Guide version | 1.0 |
| آخر تحديث · Last updated | 2026-12-09 |
| الكود الموثّق · Documented code | `main` @ `34388ad` (طلب الدمج 46 لتصميم التطبيق غير مدموج · PR 46 app redesign not merged) |

## المخرجات · Outputs

| الملف · File | الوصف · Description |
|---|---|
| [`pdf/دليل-الاستخدام-ar.pdf`](pdf/) · [`pdf/user-guide-en.pdf`](pdf/) | الدليل الكامل PDF بالعربية والإنجليزية · Full guide as PDF, Arabic and English |
| [`pdf/دليل-البدء-السريع-ar.pdf`](pdf/) · [`pdf/quick-start-en.pdf`](pdf/) | دليل البدء السريع · Quick start guide |
| [`html/ar/index.html`](html/ar/index.html) · [`html/en/index.html`](html/en/index.html) | نسخة HTML قابلة للبحث مع فهرس جانبي · Searchable HTML with a side table of contents |
| [`ar/`](ar/) · [`en/`](en/) | فصول Markdown قابلة للتحديث (01–11) · Updatable Markdown chapters (01–11) |
| [`ar/QUICK_START.md`](ar/QUICK_START.md) · [`en/QUICK_START.md`](en/QUICK_START.md) | البدء السريع · Quick start |
| [`SCREEN_INDEX.md`](SCREEN_INDEX.md) | فهرس كل الشاشات والميزات بالأرقام المرجعية · Index of every screen and feature by ID |
| [`ROLES_MATRIX.md`](ROLES_MATRIX.md) | مصفوفة الأدوار والصلاحيات والخطط · Roles, permissions and plans matrix |
| [`COVERAGE_MATRIX.md`](COVERAGE_MATRIX.md) | مصفوفة تغطية التوثيق (ناجح / فاشل / غير متحقق) · Documentation coverage matrix (pass / fail / not verified) |
| [`INCOMPLETE_FEATURES_REPORT.md`](INCOMPLETE_FEATURES_REPORT.md) | تقرير الوظائف غير المكتملة والمشكلات · Incomplete features and issues report |
| [`diagrams/`](diagrams/) | المخططات SVG (المصدر Mermaid في الفصل 7) · Diagrams as SVG (Mermaid source in chapter 7) |
| [`screenshots/`](screenshots/) | مكتبة اللقطات · Screenshot library |

### مكتبة اللقطات · Screenshot library

| المجلد · Folder | المحتوى · Content |
|---|---|
| `screenshots/web-ar`, `web-en`, `web-dark` | شاشات الويب W-xxx بالعربية والإنجليزية والوضع الداكن، مع التبويبات `-tN` والنوافذ `-mN` · Web screens, tabs and dialogs |
| `screenshots/annotated/…` | نفس اللقطات مع الدوائر المرقّمة · The same with numbered callouts |
| `screenshots/special-ar`, `special-en` | الدخول، الأدوار، الصفحات العامة S-xxx · Sign-in, roles, public pages |
| `screenshots/driver` | تطبيق السائق D-xx (فاتح، داكن، إنجليزي) · Driver app (light, dark, English) |
| `screenshots/flows/web/<test>`, `flows/driver/<test>` | خطوات كل اختبار متصفح آلي · Steps of each automated browser test |
| `screenshots/driver-pr46-preview` | معاينة التصميم الجديد من طلب الدمج 46 (غير مدموج) · New design preview from PR 46 (not merged) |

كل اللقطات من بيئة محلية ببيانات شركات العرض («عرض: …»). لا بيانات أو كلمات مرور حقيقية.
All screenshots come from a local environment with demo company data. No real data or passwords.

## إعادة البناء · How to rebuild

الأدوات في `tools/`. يحتاج Node 20+ وPython 3 مع Pillow وPlaywright مع Chromium.
Tools are in `tools/`. Needs Node 20+, Python 3 with Pillow, and Playwright with Chromium.

1. **شغّل المنصة محليًا · Run the platform locally**: PostgreSQL 16 + PostGIS، `db/bootstrap.sql` ثم `db/migrate.sh`؛ الخادم بـ `OTP_DEV_ECHO=1 RATE_LIMIT_DISABLED=1` على 3000؛ الويب على 3001 (و3002 بـ `LOGIN_PHONE=1` للقطة الدخول بالجوال)؛ نسخة الويب للتطبيق على 8080 (`flutter build web --dart-define=API_URL=http://localhost:3000`).
2. **بيانات العرض · Demo data**: `scripts/demo-seed.mjs` ثم `tools/capture/setup-roles.mjs` و`make-data.mjs`. كلمات المرور تُمرَّر بمتغيرات بيئة · Passwords come from environment variables: `OWNER_PASSWORD`, `ROLE_PASSWORD`, `TEMP_PASSWORD`, `PLATFORM_PASSWORD`, `DEMO_PASSWORD` (قيم محلية تختارها أنت، لا تستعمل كلمات مرور حقيقية · local values of your choice, never real passwords).
3. **الالتقاط · Capture** (`tools/capture/`):
   - `node capture-web.mjs <out>/web-ar-light ar light` · `… <out>/web-en-light en light` · `… <out>/web-ar-dark ar dark`
   - `node capture-special.mjs <out>/special-ar ar` · `… <out>/special-en en`
   - `node capture-driver.mjs <out>/driver-app` · `node capture-driver-en.mjs <out>/driver-app`
   - `OUT=<out> bash run-web-e2e.sh` · `OUT=<out> bash run-driver-e2e.sh`
4. **التنظيم والترقيم · Organize and annotate**: `python3 tools/organize.py <out> documentation [pr46-dir]` ثم من `documentation/`: `python3 tools/annotate.py data/annotate-spec.json` و`python3 tools/annotate.py data/annotate-driver-spec.json`.
5. **البناء · Build**: `cd tools && npm install && node build.mjs` (أو `--no-pdf`). يولّد الفصول 03 و04 و11 من بيانات الالتقاط في `data/`، والمصفوفات، وHTML وPDF.
   Generates chapters 03, 04 and 11 from the capture data in `data/`, the matrices, HTML and PDF.

الفصول 01، 02، 05–10 مكتوبة يدويًا: حدّثها عند تغيّر الوظائف. نصوص الشاشات في `tools/content/screens.mjs`.
Chapters 01, 02 and 05–10 are hand-written: update them when features change. Screen texts are in `tools/content/screens.mjs`.

# 8. الأدوار والصلاحيات

الأدوار ثابتة في قاعدة البيانات (جدول `org.role`) ولا يوجد حاليًا إنشاء أدوار مخصصة. الشركة تُحدَّد من رمز الدخول الموقّع فقط، وكل جدول محمي بسياسات RLS فلا ترى شركة بيانات أخرى. المصفوفة التالية مأخوذة من صلاحيات كل دور في قاعدة البيانات، **ومتحقق منها** بالدخول بحساب لكل دور ومقارنة القائمة الجانبية الظاهرة (الصور S-011 إلى S-018 في الفصل 2).

## 8.1 أنواع المستخدمين

| الدور | الرمز | أين يعمل | الوصف |
|---|---|---|---|
| المالك | `owner` | الويب | كل الصلاحيات (`*`)، ينشئ الشركة، الوحيد الذي يمنح دور مالك |
| المدير | `admin` | الويب | إدارة التشغيل والأسطول والمستخدمين والإعدادات، يقرأ المالية ولا يعدّلها |
| الموزّع | `dispatcher` | الويب | المهام والإسناد، يقرأ الأسطول والعملاء والتقارير |
| المحاسب | `accountant` | الويب | الفوترة والتحصيل والعملاء والتقارير، يقرأ التشغيل |
| مشرف الفرع | `branch_supervisor` | الويب | مهام وإسناد ضمن فروعه، يقرأ الأسطول والعملاء |
| الخبير الفني | `expert` | الويب | قراءة المهام والإعدادات واعتماد الثوابت الفنية |
| السائق / العامل الميداني | `driver` | تطبيق الجوال | مهامه فقط، وورديته |
| العميل | `customer` | بوابة الويب | طلبات عميله فقط |
| الموظف | `employee` | صفحة الويب | طلب مركبة ومتابعة طلباته |
| مشرف المنصة | (جدول `platform.admin`) | الويب | لوحة المنصة لكل الشركات، يُضاف من قاعدة البيانات فقط |

## 8.2 الصلاحيات الخام لكل دور

| الدور | الصلاحيات |
|---|---|
| owner | `*` |
| admin | org:read, org:write, members:read, members:write, tasks:read, tasks:write, tasks:assign, fleet:read, fleet:write, billing:read, reports:read, customers:read, customers:write, vehicle_requests:own |
| dispatcher | org:read, tasks:read, tasks:write, tasks:assign, fleet:read, reports:read, customers:read, vehicle_requests:own |
| accountant | org:read, tasks:read, billing:read, billing:write, reports:read, customers:read, customers:write, fleet:read, vehicle_requests:own |
| branch_supervisor | org:read, tasks:read, tasks:write, tasks:assign, fleet:read, members:read, customers:read, vehicle_requests:own |
| expert | constants:approve, tasks:read, org:read |
| driver | tasks:read_own, tasks:update_own, shift:own |
| customer | portal:own |
| employee | vehicle_requests:own |

## 8.3 مصفوفة الشاشات والإجراءات

الرموز: **ع** عرض · **إ** إضافة · **ت** تعديل · **ح** حذف/إلغاء/إيقاف (لا يوجد حذف نهائي للسجلات التشغيلية) · **م** موافقة/رفض · **ص** تصدير · — لا وصول.

| الشاشة | المالك | المدير | الموزّع | المحاسب | مشرف الفرع | الخبير | السائق | العميل | الموظف |
|---|---|---|---|---|---|---|---|---|---|
| لوحة التوزيع، المهام، تفاصيل المهمة | ع إ ت ح م | ع إ ت ح م | ع إ ت ح م | ع | ع إ ت ح م (فروعه) | ع | — (مهامه في التطبيق) | — | — |
| شاشات الأنشطة | ع إ ت ح م | ع إ ت ح م | ع إ ت ح م | ع | ع إ ت ح م | ع، م للثوابت الفنية | — | — | — |
| الخريطة الحية | ع | ع | ع | ع | ع | — | — | — | — |
| المركبات، الأجهزة، التنبيهات، السائقون، الوثائق، الصيانة، المصروفات | ع إ ت ح م | ع إ ت ح م | ع | ع | ع | — | — | — | — |
| العملاء، العقود | ع إ ت | ع إ ت | ع | ع إ ت | ع | — | — | — | — |
| الفواتير، الذمم والتحصيل | ع إ ت ح | ع | — | ع إ ت ح | — | — | — | — | — |
| التقارير (مع تصدير CSV) | ع ص | ع ص | ع ص | ع ص | — | — | — | — | — |
| الإعدادات: عرض | ع | ع | ع | ع | ع | ع | — | — | — |
| الإعدادات: الأنشطة، الفروع، الفوترة | ت | ت | — | — | — | — | — | — | — |
| الإعدادات: المستخدمون والدعوات | إ ت ح | إ ت ح | — | — | ع | — | — | — | — |
| الإعدادات: حسابي | ت | ت | ت | ت | ت | ت | — | — | — |
| طلبات المركبات | ع إ | ع إ | ع إ | ع إ | ع إ | — | — | — | ع إ |
| بوابة العميل | — | — | — | — | — | — | — | ع إ ح (طلباته) | — |
| تطبيق السائق | — | — | — | — | — | — | ع ت (مهامه، ورديته) | — | — |
| لوحة المنصة | فقط إن كان مشرف منصة | | | | | | | | |

**ملاحظات**
- الإضافة والتعديل في القائمة أعلاه تعتمد على الصلاحية في الخادم؛ الزر قد يظهر للجميع لكن الخادم يرفض بـ «ليست لديك صلاحية لهذا الإجراء» لمن لا يملكها.
- مبالغ ملف المركبة (العقود والدفعات) تظهر لمن لديه `billing:read` فقط؛ الموزّع يرى الملف بلا مبالغ.
- **النطاق**: يمكن تقييد أي عضو بكيانات قانونية أو فروع محددة، فلا يرى إلا بياناتها (مطبّق في قاعدة البيانات على المهام والمركبات والعمال وعقود التأجير، وجزئيًا على بيانات بعض الأنشطة).
- **اعتماد الساعات** في التوريد يكون للعميل من البوابة، و**موافقة طلب المركبة** لمدير الإدارة المحدد في الأسطول الداخلي.
- **ثوابت الخرسانة** (السعة ورسوم الانتظار) تحتاج اعتماد دور «خبير فني».

## 8.4 الباقات والاشتراكات

| الخطة | المركبات | السائقون | المستخدمون | المهام شهريًا | التجربة | فترة السماح |
|---|---|---|---|---|---|---|
| تجربة (trial) | بلا حد | بلا حد | بلا حد | بلا حد | 14 يومًا | 7 أيام |
| أساسية (basic) | 10 | 15 | 5 | 2000 | 14 يومًا | 7 أيام |
| احترافية (pro) | 50 | 75 | 20 | بلا حد | 14 يومًا | 7 أيام |
| مؤسسات (enterprise) | بلا حد | بلا حد | بلا حد | بلا حد | 14 يومًا | 14 يومًا |
| برنامج تجريبي (pilot، غير معلنة) | بلا حد | بلا حد | بلا حد | بلا حد | — | 14 يومًا |

- الحدود تُفحص داخل قاعدة البيانات عند كل إضافة، وتجاوزها يعرض «وصلت إلى حد خطة الاشتراك في … لرفع الحد تواصل مع إدارة المنصة».
- لكل خطة قائمة **أنشطة مسموحة**؛ لا يُفعّل نشاط خارجها.
- الأسعار للعرض فقط ويحددها مالك المنصة؛ لا توجد أسعار افتراضية ولا بوابة دفع.
- الحالة: تجربة ← نشطة ← متأخرة (فترة سماح مع لافتة لكل المستخدمين) ← موقوفة (لا دخول، والبيانات باقية).

## 8.5 ما يستطيع مالك المنصة تفعيله أو تعطيله

- إنشاء الخطط وتعديل حدودها وأنشطتها المسموحة.
- نقل أي شركة إلى خطة مع سبب يُكتب في سجل المنصة.
- تسجيل دفعة يدوية تمد الاشتراك.
- إيقاف شركة أو إعادة تفعيلها (الشركة لا تستطيع رفع حالتها بنفسها).
- مراقبة حالة النظام (أخطاء الخادم منذ التشغيل، المهام الدورية).
- لا يستطيع حذف بيانات أي شركة من الواجهة.


---

# 8. Roles and permissions

Roles are fixed in the database (table `org.role`); custom roles cannot be created at present. The company is taken from the signed access token only, and every table is protected by RLS policies, so one company never sees another's data. The matrix below comes from each role's permissions in the database **and was verified** by signing in with one account per role and comparing the visible side menu (images S-011 to S-018 in chapter 2).

## 8.1 User types

| Role | Code | Where | Description |
|---|---|---|---|
| Owner | `owner` | Web | All permissions (`*`), creates the company, the only one who can grant the owner role |
| Admin | `admin` | Web | Manages operations, fleet, users and settings; reads finance but does not change it |
| Dispatcher | `dispatcher` | Web | Tasks and assignment; reads fleet, customers and reports |
| Accountant | `accountant` | Web | Billing, collection, customers and reports; reads operations |
| Branch supervisor | `branch_supervisor` | Web | Tasks and assignment within their branches; reads fleet and customers |
| Technical expert | `expert` | Web | Reads tasks and settings, approves technical constants |
| Driver / field worker | `driver` | Mobile app | Their own tasks and shift only |
| Customer | `customer` | Web portal | Their customer's orders only |
| Employee | `employee` | Web page | Request a vehicle and follow their requests |
| Platform admin | (table `platform.admin`) | Web | Platform panel for all companies; added from the database only |

## 8.2 Raw permissions per role

| Role | Permissions |
|---|---|
| owner | `*` |
| admin | org:read, org:write, members:read, members:write, tasks:read, tasks:write, tasks:assign, fleet:read, fleet:write, billing:read, reports:read, customers:read, customers:write, vehicle_requests:own |
| dispatcher | org:read, tasks:read, tasks:write, tasks:assign, fleet:read, reports:read, customers:read, vehicle_requests:own |
| accountant | org:read, tasks:read, billing:read, billing:write, reports:read, customers:read, customers:write, fleet:read, vehicle_requests:own |
| branch_supervisor | org:read, tasks:read, tasks:write, tasks:assign, fleet:read, members:read, customers:read, vehicle_requests:own |
| expert | constants:approve, tasks:read, org:read |
| driver | tasks:read_own, tasks:update_own, shift:own |
| customer | portal:own |
| employee | vehicle_requests:own |

## 8.3 Screens and actions matrix

Legend: **V** view · **A** add · **E** edit · **D** delete/cancel/suspend (operational records are never hard-deleted) · **Ap** approve/reject · **X** export · — no access.

| Screen | Owner | Admin | Dispatcher | Accountant | Branch sup. | Expert | Driver | Customer | Employee |
|---|---|---|---|---|---|---|---|---|---|
| Dispatch board, tasks, task details | V A E D Ap | V A E D Ap | V A E D Ap | V | V A E D Ap (own branches) | V | — (own tasks in the app) | — | — |
| Activity screens | V A E D Ap | V A E D Ap | V A E D Ap | V | V A E D Ap | V, Ap for technical constants | — | — | — |
| Live map | V | V | V | V | V | — | — | — | — |
| Vehicles, devices, alerts, drivers, documents, maintenance, expenses | V A E D Ap | V A E D Ap | V | V | V | — | — | — | — |
| Customers, contracts | V A E | V A E | V | V A E | V | — | — | — | — |
| Invoices, receivables and collection | V A E D | V | — | V A E D | — | — | — | — | — |
| Reports (with CSV export) | V X | V X | V X | V X | — | — | — | — | — |
| Settings: view | V | V | V | V | V | V | — | — | — |
| Settings: activities, branches, billing | E | E | — | — | — | — | — | — | — |
| Settings: users and invitations | A E D | A E D | — | — | V | — | — | — | — |
| Settings: my account | E | E | E | E | E | E | — | — | — |
| Vehicle requests | V A | V A | V A | V A | V A | — | — | — | V A |
| Customer portal | — | — | — | — | — | — | — | V A D (own orders) | — |
| Driver app | — | — | — | — | — | — | V E (own tasks, shift) | — | — |
| Platform panel | only if platform admin | | | | | | | | |

**Notes**
- Add and edit above depend on the server permission; a button may be visible to everyone, but the server refuses with "You do not have permission for this action" when the permission is missing.
- Amounts in the vehicle profile (contracts and payments) are shown only with `billing:read`; a dispatcher sees the profile without amounts.
- **Scope**: any member can be limited to specific legal entities or branches, and then sees only their data (enforced in the database for tasks, vehicles, workers and rental contracts, and partly for some activity data).
- **Hours approval** in driver supply belongs to the customer through the portal, and **vehicle request approval** to the department manager set in the internal fleet.
- **Concrete constants** (capacity and waiting fees) need approval by a "technical expert".

## 8.4 Plans and subscriptions

| Plan | Vehicles | Drivers | Users | Tasks per month | Trial | Grace period |
|---|---|---|---|---|---|---|
| Trial (trial) | no limit | no limit | no limit | no limit | 14 days | 7 days |
| Basic (basic) | 10 | 15 | 5 | 2000 | 14 days | 7 days |
| Pro (pro) | 50 | 75 | 20 | no limit | 14 days | 7 days |
| Enterprise (enterprise) | no limit | no limit | no limit | no limit | 14 days | 14 days |
| Pilot programme (pilot, hidden) | no limit | no limit | no limit | no limit | — | 14 days |

- Limits are checked inside the database on every insert; going over shows "Subscription plan limit reached for …; to raise the limit contact the platform administration".
- Each plan has a list of **allowed activities**; an activity outside it cannot be enabled.
- Prices are for display only and set by the platform owner; there are no default prices and no payment gateway.
- Status: trial → active → past due (grace period with a banner for all users) → suspended (no sign-in, data kept).

## 8.5 What the platform owner can turn on or off

- Create plans and change their limits and allowed activities.
- Move any company to a plan, with a reason written to the platform log.
- Record a manual payment that extends the subscription.
- Suspend or reactivate a company (a company cannot raise its own status).
- Monitor system status (server errors since start-up, background jobs).
- Cannot delete any company's data from the UI.

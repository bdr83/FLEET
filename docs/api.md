# واجهات API

كل الواجهات تحت `/v1`. الشركة تأتي من الـ access token فقط. كل واجهة تعلن صلاحيتها بـ `@Perm()`، والعضوية والدور والنطاق تُقرأ من قاعدة البيانات مع كل طلب.

## الدخول (P1)

| الطريقة | المسار | الوصف |
|---|---|---|
| POST | `/auth/otp/request` | `{phone}` يرسل رمزًا من 6 أرقام (5 دقائق، 5 محاولات، فاصل 60 ثانية، 5 في الساعة) |
| POST | `/auth/otp/verify` | `{phone, code}` → `user_token` (10 دقائق) + قائمة الشركات |
| POST | `/auth/register` | `{email, password, display_name?}` حساب جديد (كلمة مرور 8 أحرف على الأقل، تُخزن scrypt) → `user_token` + قائمة الشركات؛ بريد مستخدم = 409 |
| POST | `/auth/login` | `{email, password}` → `user_token` + قائمة الشركات؛ 10 محاولات خاطئة تقفل الحساب 15 دقيقة (429) |
| POST | `/auth/password/forgot` | `{email}` يرسل رابط استعادة صالحًا ساعة لمرة واحدة؛ الرد نفسه للبريد غير المسجل؛ 503 `email_unavailable` بلا SMTP |
| POST | `/auth/password/reset` | `{token, password}` → `user_token` + قائمة الشركات |
| POST | `/auth/password/change` | `{current_password, new_password}` بـ access_token |
| GET | `/auth/methods` | `{password: true, password_reset}` لصفحة الدخول |
| GET | `/auth/memberships` | بـ user_token |
| POST | `/auth/token` | `{tenant_id}` بـ user_token → `access_token` (15 دقيقة) + `refresh_token` (30 يومًا) |
| POST | `/auth/refresh` | تدوير؛ إعادة استخدام رمز قديم تلغي كل جلسات المستخدم في الشركة |
| POST | `/auth/logout` | يلغي refresh token |
| POST | `/auth/mfa/verify` | `{mfa_token, code}` أو `{mfa_token, recovery_code}` → `user_token` + الشركات. أي دخول لحساب مفعّل عليه 2FA يعيد `{mfa_required: true, mfa_token}` (5 دقائق) بدل `user_token` |
| GET | `/auth/mfa` | حالة 2FA وعدد رموز الاسترداد المتبقية (access_token) |
| POST | `/auth/mfa/setup` | `{current_password}` → `{secret, otpauth_url}` |
| POST | `/auth/mfa/enable` | `{code}` → `{recovery_codes}` تُعرض مرة واحدة |
| POST | `/auth/mfa/disable` | `{current_password, code}` |
| POST | `/auth/mfa/recovery-codes` | `{code}` رموز جديدة تلغي القديمة |
| GET | `/auth/invitations/:token` | بيانات الدعوة (الشركة، الدور، البريد، وهل للبريد حساب) |
| POST | `/auth/invitations/accept` | `{token, password, display_name?}` → `user_token` + الشركات. حساب قائم يثبت كلمة مروره، جديد يضع كلمة مروره. الرابط لمرة واحدة |

حساب أضافه مدير بكلمة مرور أولى يتلقى `password_change_required: true`، وكل مسار عدا `/me` وتغيير كلمة المرور يرد 403 `password_change_required` حتى يغيّرها.

إضافة عضو (`POST /members`) تقبل `phone` أو `email`، ومع البريد كلمة مرور أولى اختيارية `password` تُطبَّق فقط إن لم يكن للحساب كلمة مرور.

## الأنشطة (الحزم القطاعية)

| الطريقة | المسار | الوصف |
|---|---|---|
| GET | `/packs` | `{available, enabled}`: الحزم المتاحة (لكل حزمة `stage`: `launch` جاهزة، `pilot` تجريبية، `restricted` تحتاج اعتماد إجراءات سلامة) (delivery، freight، staffing، concrete، internal، distribution، coldchain، courier، moving، containers، tankers، warehouse، ecommerce، school، shuttle، taxi، tour، equipment، rental، oilgas، cranes، service، waste) والمفعّلة للشركة |
| PUT | `/packs` | `{packs: [...]}` بصلاحية `org:write`؛ يُسجَّل في سجل التدقيق |

`POST /tenants` يقبل `packs` (بدونها تُفعَّل الحزم الجاهزة فقط: delivery، staffing، concrete، internal، distribution). مسارات حزمة غير مفعّلة ترد 403 `pack_disabled`، وكذلك إنشاء مهمة من نوعها. أنواع المهام العامة (خارج الحزم) مسموحة دائمًا. `GET /me` يعيد `packs`.

## المؤسسة

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| POST | `/tenants` | user_token | إنشاء مؤسسة تجريبية + أول شركة قانونية + المستخدم مالكًا |
| GET | `/me` | org:read | الدور والصلاحيات والنطاق |
| GET/POST | `/legal-entities` | org:read / org:write | |
| GET/POST/PATCH | `/branches` | org:read / org:write | |
| GET | `/members` | members:read | |
| POST | `/members` | members:write | `{phone, role_code, scope_legal_entity_ids?, scope_branch_ids?, valid_until?}` |
| PATCH | `/members/:id` | members:write | تغيير الدور أو النطاق أو مدة الصلاحية |
| DELETE | `/members/:id` | members:write | إلغاء فوري + إلغاء الجلسات |
| GET/POST | `/members/invitations` | members:read / members:write | `{email, role_code, scope_*?, expires_days? (1–30)}` → `invite_url` يُعرض مرة واحدة، ويُرسل بالبريد إن كان SMTP مضبوطًا |
| DELETE | `/members/invitations/:id` | members:write | إلغاء دعوة لم تُقبل |
| GET | `/audit-log` | members:read | آخر 200 حدث |

قواعد: المالك وحده يمنح دور المالك أو يعدّل مالكًا، ولا تبقى مؤسسة بلا مالك.

## الأدوار القياسية

owner (كل شيء)، admin، dispatcher، accountant، branch_supervisor، driver، customer، employee، expert (اعتماد الثوابت فقط). التفاصيل في `db/migrations/0005_identity.sql`.

## الأسطول والسائقون (P2)

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/assets?status=&type=&branch_id=` | fleet:read | المركبات والمعدات ضمن نطاق المستخدم |
| GET | `/assets/:id` | fleet:read | 404 إذا كانت خارج النطاق |
| POST | `/assets` | fleet:write | `{legal_entity_id, asset_type, plate_no?, branch_id?, make?, model?, year?, vin?, odometer_km?, capacity?, notes?}` |
| PATCH | `/assets/:id` | fleet:write | العدّاد لا يرجع للخلف، رقم اللوحة فريد داخل المؤسسة |
| GET | `/workers?status=&kind=` | fleet:read | السائقون والمناديب والفنيون |
| GET | `/workers/:id` | fleet:read | |
| POST | `/workers` | fleet:write | `{legal_entity_id, kind, display_name, phone?, branch_id?}`. مع رقم الهاتف تُنشأ عضوية driver تلقائيًا ليدخل تطبيق السائق |
| PATCH | `/workers/:id` | fleet:write | `status: left` يلغي عضوية السائق وجلساته فورًا |
| GET | `/documents?asset_id=&worker_id=` | fleet:read | الوثائق السارية |
| GET | `/documents/expiring?days=30` | fleet:read | المنتهية والتي تنتهي خلال N يومًا، مع `days_left` و`state` |
| POST | `/documents` | fleet:write | `{doc_type, asset_id XOR worker_id, number?, issued_on?, expires_on?}`. تأخذ شركة المالك تلقائيًا |
| DELETE | `/documents/:id` | fleet:write | أرشفة |

أنواع المركبات: car, motorbike, van, pickup, truck, mixer, pump, trailer, bus, other.
أنواع الوثائق: driving_license, vehicle_registration, insurance, civil_id, residency, work_permit, inspection, other. [تحقق محلي] قائمة الوثائق الإلزامية لكل نشاط في الكويت.

## تطبيق السائق (P3)

كل الواجهات تعمل على سجل السائق المرتبط بالمستخدم الداخل، ولا تقبل رقم سائق من التطبيق.

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/driver/me` | shift:own | بيانات السائق والمناوبة المفتوحة |
| POST | `/driver/shifts` | shift:own | بدء مناوبة `{client_op_id, asset_id?, odometer_km?, started_at?}`. إعادة الطلب نفسه تعيد المناوبة نفسها. 409 إن كانت له مناوبة مفتوحة أو المركبة مع سائق آخر |
| POST | `/driver/shifts/:id/end` | shift:own | إنهاء المناوبة `{odometer_km?, ended_at?}`. يعيد المركبة "متاحة"، والتكرار آمن |
| POST | `/driver/locations` | shift:own | دفعة حتى 500 نقطة `{points:[{recorded_at, lat, lng, accuracy_m?, speed_mps?, heading?, battery_pct?, source?}]}`. تُحفظ فقط النقاط داخل مناوبة، وتُتجاهل المكررة. الرد: `received, stored, duplicates, outside_shift, out_of_window` |
| GET | `/driver/tasks` | tasks:read_own | مهامي غير المنتهية |
| POST | `/driver/sync` | tasks:update_own | طابور العمليات دون اتصال `{ops:[{type:'task_status', client_op_id, task_id, to_status, occurred_at, note?}]}`. لكل عملية نتيجة: applied أو duplicate أو rejected مع السبب |

قواعد:
- انتقالات السائق: assigned→accepted→in_progress→completed أو failed. الفشل يتطلب سببًا (`note`).
- الوقت المقبول من الجهاز: حتى 7 أيام للخلف و5 دقائق للأمام.
- لا تتبع خارج المناوبة (D6)، وتُحذف نقاط المواقع بعد 90 يومًا تلقائيًا (`LOCATION_RETENTION_DAYS`).

## المهام والتوزيع (P4)

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/tasks?status=a,b&worker_id=&branch_id=&from=&to=&unassigned=true` | tasks:read | قائمة المهام مع السائق والمركبة |
| GET | `/tasks/:id` | tasks:read | المهمة مع سجل الحالات (`events`) |
| POST | `/tasks` | tasks:write | `{legal_entity_id, sector_pack, branch_id?, window?:{from,to}, attributes?, ref?, draft?}`. `ref` يمنع تكرار الطلب نفسه |
| PATCH | `/tasks/:id` | tasks:write | `{version, attributes?, window?, branch_id?}`. قبل بدء السائق فقط |
| POST | `/tasks/:id/publish` | tasks:write | مسودة → جاهزة |
| POST | `/tasks/:id/assign` | tasks:assign | `{version, worker_id, asset_id?, exclusive?}`. إسناد أو إعادة إسناد |
| POST | `/tasks/:id/unassign` | tasks:assign | تعود للطابور |
| POST | `/tasks/:id/cancel` | tasks:write | `{version, reason}` |
| POST | `/tasks/:id/review` | tasks:write | مكتملة → مراجَعة |
| POST | `/tasks/:id/reopen` | tasks:write | فاشلة → جاهزة لإسناد جديد |
| GET | `/dispatch/board?date=YYYY-MM-DD&tz=Asia/Kuwait` | tasks:read | أعداد اليوم حسب الحالة، طابور غير المسندة، السائقون مع المناوبة وعدد المهام وآخر موقع |
| GET | `/shifts?open=true&worker_id=` | fleet:read | المناوبات |
| POST | `/shifts/:id/end` | fleet:write | `{reason}`. إنهاء مناوبة نسيها السائق، ويتوقف التتبع فورًا |

قواعد:
- كل تعديل أو انتقال يتطلب `version` الحالي، وإلا 409 مع `current_version` (منع ضياع التعديلات بين مشرفَين).
- `exclusive: true` يمنع تداخل حجوزات السائق نفسه (سائق مؤجَّر، رحلة خلاطة). بدونه يمكن إسناد عدة طلبات توصيل متزامنة.
- المركبة لا تُحجز في مهمتين متداخلتين أبدًا. في التوصيل تُربط المركبة بالمناوبة لا بكل طلب.
- السائق والمركبة من الشركة القانونية نفسها للمهمة.
- آخر موقع لا يظهر في اللوحة إلا للسائق الذي في مناوبة مفتوحة (D6).

## الخريطة الحية والتقارير (P5)

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/map/live?since=&stale_after=300` | fleet:read | السائقون في مناوبة مفتوحة: آخر موقع، البطارية، المهمة الحالية، و`stale` إذا انقطع الموقع. مع `since` (قيمة `server_time` من الرد السابق) يعيد من تحرّك فقط |
| GET | `/shifts/:id/track` | fleet:read | مسار المناوبة لإعادة العرض، مع المسافة والمدة وأعلى سرعة |
| GET | `/map/vehicles?since=&stale_after=600` | fleet:read | المركبات بأجهزة تتبع وآخر حالتها (الموقع، السرعة، المحرك، العداد، الوقود، الحرارة)، والسائق إن كان في مناوبة. مستقلة عن الهواتف والمناوبات |

## أجهزة التتبع (Telematics)

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/telematics/devices?status=` | fleet:read | الأجهزة مع التركيب الحالي وآخر اتصال |
| POST | `/telematics/devices` | fleet:write | `{vendor: teltonika\|jimi\|tracksolid\|queclink\|ruptela\|generic\|other, imei, model?, serial_no?, firmware?, sim_iccid?, sim_msisdn?, sim_carrier?, notes?}` → الجهاز + `device_key` يظهر مرة واحدة. IMEI مسجّل لجهاز فعّال = 409 `imei_registered` |
| GET | `/telematics/devices/:id` | fleet:read | التفاصيل + سجل التركيب + آخر نقطة |
| PATCH | `/telematics/devices/:id` | fleet:write | الطراز والبرنامج والشريحة والملاحظات، و`status` (in_stock، faulty، retired). الاستبعاد يلغي المفتاح |
| POST | `/telematics/devices/:id/key` | fleet:write | مفتاح جديد؛ القديم يتوقف فورًا |
| POST | `/telematics/devices/:id/install` | fleet:write | `{asset_id, installed_at?, is_primary? (true), notes?}`؛ 409 `vehicle_has_primary_device` أو `device_installed` |
| POST | `/telematics/devices/:id/remove` | fleet:write | `{removed_at?, reason?, faulty?}` |
| GET | `/assets/:id/telematics` | fleet:read | آخر حالة المركبة وأجهزتها الحالية والسابقة |
| GET | `/assets/:id/track?from=&to=` | fleet:read | مسار المركبة من جهازها (افتراضيًا آخر 24 ساعة، حتى 7 أيام، 10,000 نقطة) مع المسافة وأعلى سرعة وفرق العداد |
| POST | `/telematics/ingest` | ترويسة `X-Device-Key` | `{points: [{recorded_at, lat?, lng?, speed_kmh?, heading?, altitude_m?, satellites?, hdop?, ignition?, movement?, odometer_km?, engine_hours?, ext_voltage?, battery_voltage?, fuel_pct?, fuel_l?, temp1_c?, temp2_c?, event?, io?}]}` حتى 500 نقطة → `{received, stored, duplicates, not_installed, out_of_window, invalid, errors}` |

### المناطق والتنبيهات والرحلات

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET/POST | `/geofences` | fleet:read / fleet:write | `{name, kind: circle, center: [lat, lng], radius_m}` أو `{name, kind: polygon, points: [[lat, lng], ...]}` (3–200 زاوية، غير متقاطع) |
| PATCH | `/geofences/:id` | fleet:write | `{name?, active?}`؛ لا حذف |
| GET/POST | `/alert-rules` | fleet:read / fleet:write | `{name, kind, threshold?, geofence_id?, asset_ids? (null = الكل), params?, cooldown_min? (10)}`. الأنواع: `overspeed` (كم/س، ومع `geofence_id` داخل المنطقة فقط)، `geofence_enter`، `geofence_exit`، `low_voltage` (فولت)، `unplug`، `after_hours` (`params: {from, to}` بتوقيت الكويت)، `device_offline` (دقائق) |
| PATCH | `/alert-rules/:id` | fleet:write | الاسم والحد والمركبات والدوام والتهدئة والتفعيل |
| GET | `/alerts?status=open\|acknowledged\|all&kind=&asset_id=&before=` | fleet:read | الأحدث أولًا، 100 لكل صفحة مع `next_cursor`، و`open` عدد المفتوحة |
| POST | `/alerts/:id/ack` | fleet:write | `{note?}`؛ مرة واحدة (409 بعدها) |
| GET | `/assets/:id/trips?date=YYYY-MM-DD` | fleet:read | رحلات وتوقفات يوم بتوقيت الكويت مع المجاميع |

تُقيَّم القواعد عند الاستقبال على النقاط الأحدث من آخر حالة للمركبة وبترتيبها الزمني. أول رؤية للمركبة تسجّل هل هي داخل المنطقة دون تنبيه. التنبيه نفسه (القاعدة + المركبة + الوقت) لا يُكتب مرتين، ولا يتكرر للمركبة قبل انقضاء `cooldown_min`. انقطاع الجهاز يُفحص كل 5 دقائق.

### الملف الرقمي للمركبة

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| POST/PATCH | `/assets`، `/assets/:id` | fleet:write | حقول جديدة: `chassis_no`، `color`، `fuel_type` (petrol، diesel، hybrid، electric، lpg، cng، none)، `ownership_type` (owned، financed، leased، rented، client_owned)، `department`، `payload_kg`، `engine_hours`، `refrigerated`، `default_worker_id` (`null` يزيله) |
| GET | `/assets/:id/profile` | fleet:read | نظرة عامة: البيانات مع الفرع والسائق المعتاد، جهاز التتبع وآخر حالة، الوثائق (منتهية / تنتهي خلال 30 يومًا)، الصيانة المفتوحة، التنبيهات المفتوحة، تكاليف 12 شهرًا، الضمان والاستبدال والتخلص. `lifecycle.book_value` فقط لمن يملك billing:read |
| GET | `/assets/:id/activity?before=` | fleet:read | سجل التغييرات: الإجراء والفاعل والوقت وأسماء الحقول المتغيرة فقط (بلا قيم) |
| GET/PUT | `/assets/:id/lifecycle` | fleet:read + billing:read / fleet:write + billing:read | الشراء والتكلفة والمورد، الضمان (تاريخ أو كم)، الإهلاك (`straight_line`، `declining_balance`، `none`، العمر بالأشهر، القيمة المتبقية)، خطة الاستبدال، التخلص (`sold`، `scrapped`، `returned`، `written_off`، `transferred`). الحقول الغائبة تبقى. يرد `depreciation` محسوبًا (القيمة الدفترية، المتراكم، الشهري، ربح أو خسارة البيع). التخلص يجعل المركبة `retired` |
| GET/POST | `/assets/:id/contracts` | fleet:read + billing:read / fleet:write + billing:read | `{kind: financing\|lease\|rental\|insurance, counterparty, ref_no?, starts_on, ends_on?, principal?, down_payment?, periodic_amount?, period?: monthly\|quarterly\|yearly\|once, installments?, first_due_on?, coverage? (insurance), deductible?}` |
| GET | `/asset-contracts/:id` | fleet:read + billing:read | العقد مع جدول الأقساط (مدفوع، متأخر، مستحق) والمدفوعات |
| PATCH | `/asset-contracts/:id` | fleet:write + billing:read | `{status: ended\|canceled, ended_on?}` أو تصحيح `ends_on`، `ref_no`، `notes`. المبالغ والجدول ثابتة. إنهاء عقد مغلق 409 |
| POST | `/asset-contracts/:id/payments` | fleet:write + billing:read | `{installment_no, paid_on?, amount? (القسط), reference?}`؛ القسط نفسه مرتين 409 |
| GET | `/asset-contracts/attention?days=30` | fleet:read + billing:read | العقود السارية التي تنتهي خلال المدة أو عليها قسط متأخر |

### الفحص والعيوب والصيانة التصحيحية

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET/PUT | `/fleet-settings` | fleet:read / org:write | `{require_pre_trip, pre_trip_valid_hours (1–72، 12)}`. عند التفعيل لا تبدأ وردية بمركبة دون فحص قبل الرحلة بلا عيب حرج خلال المدة: `409 pre_trip_inspection_required` |
| GET/POST | `/inspection-templates` | fleet:read / fleet:write | قائمة الشركة `{name, kind: pre_trip\|post_trip\|periodic, asset_types?, items: [{code, label, severity: critical\|major\|minor}]}`؛ دونها تُطبّق القائمة الأساسية (16 بندًا) |
| PATCH | `/inspection-templates/:id` | fleet:write | `{name?, active?, items?}`؛ الفحوصات السابقة تحتفظ ببنودها |
| GET | `/inspection-checklist?asset_id=&kind=` | fleet:read | القائمة التي تنطبق على المركبة |
| GET/POST | `/inspections` | fleet:read / fleet:write | فحص من المكتب أو الورشة `{asset_id, kind, results: [{code, ok, note?}], signed_name, odometer_km?, note?, photo_ids?}`. كل بند يُجاب مرة واحدة. فلاتر `asset_id`، `failed=true`، `before` |
| GET | `/inspections/:id` | fleet:read | مع العيوب الناتجة |
| POST | `/inspections/:id/review` | fleet:write | مراجعة المشرف مرة واحدة (409 بعدها) |
| GET | `/driver/inspection-checklist?asset_id=` | shift:own | القائمة، `required`، `recent_ok`، آخر فحص |
| POST | `/driver/inspections` | shift:own | `{client_op_id, asset_id, kind, results, odometer_km?, confirmed: true}`؛ يُوقَّع باسم السائق؛ لا يتكرر |
| GET | `/defects?status=open\|closed\|all&asset_id=` | fleet:read | الحرجة أولًا، مع أمر العمل وحالة المركبة |
| POST | `/defects` | fleet:write | بلاغ عطل `{asset_id, description, severity}` |
| POST | `/defects/:id/assess` | fleet:write | `{severity?, estimate_cost?, note?}`؛ تخفيض عيب حرج يحتاج org:write وملاحظة |
| POST | `/defects/:id/approve` | fleet:write | يفتح أمر عمل تصحيحيًا (يوقف المركبة إن كان العيب حرجًا) أو `{work_order_id}` لأمر مفتوح لنفس المركبة |
| POST | `/defects/:id/verify` | fleet:write | فحص الجودة بعد إغلاق أمر العمل: `{passed: true}` يعيد المركبة للخدمة إن لم يمسكها شيء آخر؛ `{passed: false, note}` يعيده للتقييم |
| POST | `/defects/:id/defer` | fleet:write | `{until, reason}`؛ غير مسموح للعيب الحرج |
| POST | `/defects/:id/dismiss` | fleet:write | `{reason}`؛ استبعاد عيب حرج يحتاج org:write |

العيب الحرج المفتوح (بلاغ، تقييم، إصلاح، بانتظار فحص الجودة) يجعل المركبة `out_of_service` بمشغّل في قاعدة البيانات، ومشغّل آخر يرفض إعادتها إلى `available` أو `in_use` (`409 vehicle_has_critical_defect`) من أي شاشة أو قطاع. كل القطاعات ترفض إسناد مركبة `out_of_service`.

### بوابة Teltonika (TCP)

عملية منفصلة `node dist/gateway.js` (المنفذ `TELTONIKA_PORT`، افتراضيًا 5027) تستقبل أجهزة Teltonika ببروتوكولها الثنائي Codec 8 و 8E: الجهاز يعرّف نفسه بالـ IMEI، والبوابة تقبله فقط إن كان مسجّلًا بمصنّع `teltonika` لشركة فعّالة، ثم تقرّ بكل حزمة بعد حفظها. القيم: 239 المحرك، 240 الحركة، 16 العداد (متر)، 66/67 الجهد (mV)، 72/73 حرارة Dallas، 84/89 الوقود، والباقي يُحفظ خامًا في `io`. للتجربة: `node scripts/teltonika-sim.js <host> <port> <imei>`.

البروتوكول لا يحمل سرًا غير الـ IMEI، لذا تُشغَّل البوابة خلف APN خاص أو جدار حماية مقيّد بعناوين مشغّل الشرائح.

قواعد الاستقبال: النقطة نفسها (الجهاز + الوقت) لا تُخزن مرتين، فإعادة إرسال ذاكرة الجهاز آمنة. تُقبل النقاط من 7 أيام مضت حتى 5 دقائق قادمة. `lat`/`lng` معًا أو لا شيء، و(0,0) مرفوضة. القيم الغائبة تبقى فارغة لا صفرًا. النقطة تُنسب للمركبة التي كان الجهاز مركّبًا عليها وقتها. آخر حالة المركبة تأتي من جهازها الرئيسي فقط ولا ترجع للخلف، وتحتفظ بآخر موقع إن غابت الإشارة. تُحذف النقاط بعد 90 يومًا (`LOCATION_RETENTION_DAYS`).
| GET | `/reports/tasks?from=&to=&group=day\|worker\|branch&tz=&format=csv` | reports:read | الإجمالي، المكتملة، الفاشلة، الملغاة، المفتوحة، نسبة الالتزام بالموعد، متوسط مدة التنفيذ |
| GET | `/reports/drivers?from=&to=&format=csv` | reports:read | لكل سائق: المهام، الالتزام بالموعد، ساعات المناوبة، الكيلومترات من GPS |
| GET | `/reports/fleet?from=&to=&format=csv` | reports:read | لكل مركبة: المناوبات، ساعات الاستخدام، نسبة الاستغلال، الكيلومترات من العدّاد |

قواعد:
- أقصى مدة للتقرير 93 يومًا [تخمين]. المنطقة الزمنية الافتراضية Asia/Kuwait.
- المسافة تتجاهل النقاط التي دقتها أسوأ من 100 متر حتى لا يضخّم تذبذب GPS الكيلومترات [تخمين].
- ملف CSV يبدأ بـ BOM ليفتح بالعربية في Excel، والخلايا التي تبدأ بـ = أو + أو - أو @ تُسبق بعلامة ' لمنع حقن الصيغ.

## العملاء والعقود وبوابة العميل (P6)

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/customers?q=&status=` | customers:read | بحث بالاسم أو الهاتف أو الرقم المرجعي |
| GET | `/customers/:id` | customers:read | العميل مع مواقعه وعقده الفعّال |
| POST | `/customers` | customers:write | `{legal_entity_id, name, kind?, ref?, phone?, email?, cr_number?, payment_terms_days?, credit_limit?}` |
| PATCH | `/customers/:id` | customers:write | منها `status`: active أو on_hold (يوقف إنشاء مهام له) أو closed |
| POST | `/customers/:id/sites` | customers:write | `{name, address?, lat?, lng?, contact_name?, contact_phone?}` |
| PATCH | `/sites/:id` | customers:write | تعديل أو إيقاف موقع |
| GET | `/contracts?customer_id=&status=` | customers:read | |
| GET | `/contracts/:id` | customers:read | العقد مع قائمة الأسعار |
| POST | `/contracts` | customers:write | `{customer_id, starts_on, ends_on?, code?, payment_terms_days?, rates:[{unit, price, sector_pack?, included_qty?, min_charge?}]}` |
| POST/DELETE | `/contracts/:id/rates` | customers:write | في المسودة فقط |
| POST | `/contracts/:id/activate\|suspend\|resume\|end` | customers:write | |
| POST | `/contracts/:id/quote` | customers:read | `{sector_pack, quantities:{task:1, km:12}}` → البنود والإجمالي |
| GET | `/portal/me` | portal:own | بيانات العميل ومواقعه |
| GET | `/portal/tasks`, `/portal/tasks/:id` | portal:own | طلبات العميل فقط، والسائق يظهر بعد قبوله |
| POST | `/portal/tasks` | portal:own | طلب جديد يصل مسودة ليراجعه المشغّل |
| POST | `/portal/tasks/:id/cancel` | portal:own | قبل الإسناد فقط |

قواعد:
- وحدات التسعير: task, km, hour, trip, m3, ton, day, month. السعر الخاص بنوع المهمة يسبق السعر العام.
- الحساب بالفلس (3 منازل عشرية) دون كسور عائمة. الكمية المشمولة مجانية، والحد الأدنى يطبَّق على الكميات الصغيرة (مثل حمولة خرسانة صغيرة).
- عقد فعّال واحد للعميل في أي يوم. أسعار العقد الفعّال وشروط دفعه مجمّدة؛ لتغييرها يُنهى العقد ويُفعَّل عقد جديد، فتبقى كل فاتورة مرتبطة بالأسعار المتفق عليها وقتها.
- المهمة المرتبطة بعميل تأخذ عقده الفعّال في تاريخ تنفيذها (بتوقيت شركته القانونية).
- مستخدم بوابة العميل عضوية بدور customer مرتبطة بعميل واحد (`customer_id` عند إضافة العضو).

## الصيانة والمصروفات (P7)

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET/POST | `/maintenance/plans` | fleet:read / fleet:write | خطة دورية `{asset_id, name, interval_km?, interval_days?}` تبدأ من العدّاد الحالي واليوم |
| PATCH | `/maintenance/plans/:id` | fleet:write | |
| GET | `/maintenance/due?within_km=500&within_days=14` | fleet:read | المستحق قريبًا والمتأخر (`state`: due_soon أو overdue) |
| GET/POST | `/work-orders` | fleet:read / fleet:write | أمر عمل `{asset_id, kind, plan_id?, out_of_service?, vendor?, description?}` برقم تسلسلي لكل شركة وسنة |
| GET | `/work-orders/:id` | fleet:read | مع بنود التكلفة |
| POST | `/work-orders/:id/lines` | fleet:write | `{kind: part\|labor\|other, description, qty?, unit_cost}` |
| POST | `/work-orders/:id/start\|complete\|cancel` | fleet:write | الإكمال يحدّث العدّاد وعدّاد الخطة، ويعيد المركبة للخدمة، ويقيّد التكلفة مصروفًا معتمدًا |
| GET | `/expenses?status=&category=&asset_id=&worker_id=&from=&to=` | fleet:read | مع الإجمالي لكل عملة |
| POST | `/expenses` | fleet:write | مصروف من المكتب، معتمد مباشرة. الشركة القانونية تتبع المركبة أو العامل |
| POST | `/expenses/:id/approve`, `/expenses/:id/reject` | fleet:write | الرفض يتطلب سببًا، ولا يعتمد أحد مطالبته |
| POST | `/driver/expenses` | shift:own | مطالبة السائق (وقود، مواقف، رسوم طرق، غسيل) `{client_op_id, category, amount, liters?, odometer_km?}` تُربط بمناوبته ومركبته |
| GET | `/driver/expenses` | shift:own | مطالباتي |
| GET | `/reports/costs?from=&to=&group=asset\|category&format=csv` | reports:read | التكلفة لكل مركبة مع تكلفة الكيلومتر واستهلاك الوقود، أو لكل فئة |

قواعد:
- أمر العمل بـ `out_of_service` يوقف المركبة فلا تُستخدم في مناوبة ولا تُسند لمهمة، وتعود للخدمة عند إغلاق آخر أمر يوقفها.
- العدّاد لا يرجع للخلف في أي مسار.

## الفواتير والتحصيل والذمم والقيود (P8)

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| PATCH | `/legal-entities/:id/billing` | org:write | `{tax_rate, tax_number, invoice_prefix}`. الضريبة صفر افتراضيًا وتضبطها الشركة [تحقق محلي] |
| GET | `/invoices?customer_id=&status=` | billing:read | |
| GET | `/invoices/:id` | billing:read | مع البنود والدفعات المخصصة لها |
| POST | `/invoices` | billing:write | `{customer_id, period_from, period_to}` مسودة من المهام المراجَعة غير المفوترة، مسعّرة بعقد كل مهمة، مع قائمة `skipped` لما تعذّر تسعيره |
| POST | `/invoices/:id/lines` | billing:write | بند يدوي على المسودة |
| POST | `/invoices/:id/lines/:lineId/remove` | billing:write | يزيل بنود المهمة كلها فتعود لطابور الفوترة |
| POST | `/invoices/:id/issue` | billing:write | رقم متسلسل بلا فجوات لكل شركة وسنة، تاريخ الاستحقاق من شروط العقد، المهام تصبح invoiced، وقيد: مدين الذمم، دائن الإيراد والضريبة |
| POST | `/invoices/:id/void` | billing:write | `{reason}`. للمسودة أو الفاتورة غير المدفوعة: قيد عكسي وتعود المهام "مراجَعة" |
| POST | `/payments` | billing:write | `{customer_id, amount, method, allocations?, reference?}`. بلا تخصيص يُخصَّص للأقدم استحقاقًا، والباقي رصيد دائن للعميل |
| GET | `/payments?customer_id=` | billing:read | مع غير المخصص |
| POST | `/payments/:id/reverse` | billing:write | شيك مرتجع أو خطأ: قيد عكسي وتُفتح الفواتير |
| GET | `/receivables/aging?as_of=` | billing:read | لكل عميل: جاري، 1-30، 31-60، 61-90، أكثر من 90، الرصيد الدائن، وتجاوز حد الائتمان |
| GET | `/customers/:id/statement?from=&to=` | billing:read | كشف حساب: رصيد افتتاحي، الحركات برصيد متراكم، رصيد ختامي |
| POST | `/driver/cod` | tasks:update_own | السائق يسجل المبلغ المحصّل من المستلم `{client_op_id, task_id, amount}` |
| GET | `/cod/custody` | billing:read | ما في عهدة كل سائق |
| POST | `/cod/deposits` | billing:write | تسليم السائق النقد للمكتب، لا يتجاوز عهدته |
| GET | `/cod/payable` | billing:read | المستحق لكل عميل من مبالغ COD |
| POST | `/cod/payouts` | billing:write | تحويل المبالغ للعميل، أو تسويتها بفاتورته عبر دفعة `method: cod_offset` |
| GET | `/ledger/trial-balance?legal_entity_id=&as_of=` | billing:read | ميزان المراجعة |

دليل الحسابات الأولي [تخمين، يُراجع مع محاسب كل عميل]: 1000 الصندوق، 1010 البنك، 1050 عهدة السائقين، 1100 ذمم العملاء، 2000 مصروفات مستحقة، 2010 مستحقات السائقين، 2200 ضريبة مستحقة، 2300 مبالغ COD للعملاء، 4000 الإيراد، 5010 إلى 5990 المصروفات حسب الفئة.

قواعد:
- الدفتر للإضافة فقط: لا تعديل ولا حذف، والتصحيح بقيد عكسي. كل قيد متوازن لكل عملة ولشركة قانونية واحدة، ويُفحص في قاعدة البيانات عند الحفظ.
- الفاتورة الصادرة لا تُعدَّل، والمهمة لا تظهر في فاتورتين.
- المصروف المعتمد يُقيَّد تلقائيًا: مطالبة السائق دائنة لحسابه (2010)، ومصروف المكتب دائن للمصروفات المستحقة (2000).
- المنصة لا تحتفظ بأموال (D5): مبالغ COD والدفعات سجلات لأموال تحتفظ بها الشركة المشتركة نفسها.

### تسوية مستحقات التجّار (القطاع 1)

| الطريق | الصلاحية | ما يفعله |
|---|---|---|
| `GET /v1/merchant-settlements/preview?customer_id&period_to&period_from?&offset_invoices?` | `billing:read` | ما سيحمله الكشف الآن دون حفظ: تحصيلات COD غير المسوّاة حتى نهاية الفترة (بتاريخ الشركة المحلي)، الفواتير المقترح مقاصّتها، الصافي، والمحتجز حاليًا للتاجر |
| `POST /v1/merchant-settlements` | `billing:write` | مسودة (تحجز تحصيلاتها). مسودة واحدة لكل تاجر؛ 409 إن لم يوجد ما يُسوّى |
| `GET /v1/merchant-settlements?customer_id&status` و`/:id` | `billing:read` | القائمة (`line_count`)، والتفاصيل بالأسطر والمقاصّة |
| `POST /v1/merchant-settlements/:id/confirm` | `billing:write` | ترقيم `MS-YYYY-#####` ونشر المقاصّة دفعة `cod_offset` واحدة بعد إعادة التحقق من رصيد كل فاتورة |
| `POST /v1/merchant-settlements/:id/pay {reference, paid_on?}` | `billing:write` | تسجيل تحويل الصافي (مدين 2300 دائن 1010)؛ 409 إن كان المحتجز أقل (صُرف يدويًا) |
| `POST /v1/merchant-settlements/:id/void {reason}` | `billing:write` | المسودة فقط، وتحرّر تحصيلاتها |
| `GET /v1/portal/settlements` و`/:id` | `portal:own` | التاجر يرى كشوفه المعتمدة والمدفوعة فقط |

رسوم التوصيل تبقى في الفواتير (أسعار العقد)، والكشف يقاصّها من COD فقط، فلا تُفوتر مرتين.

## قطاع التوصيل delivery@1 (D1–D6)

بيانات الطلب في `attributes` ويتحقق منها القطاع عند الإنشاء والتعديل: `dropoff` و`pickup` كعنوان كويتي `{area, block, street, avenue, house, floor, apartment, notes, lat, lng, phone}`، و`recipient {name, phone}`، و`cod_amount` و`delivery_fee` و`tip` (مبالغ بثلاث خانات)، و`external_order_id`، و`items_count`. يُبنى `address` من عنوان التسليم تلقائيًا. كل طلب توصيل يحصل على رمز مستلم من 4 أرقام ورابط تتبع صالح 14 يومًا.

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET/PUT | `/delivery/settings?legal_entity_id=` | tasks:read / org:write | رمز المستلم مطلوب، الحد الأقصى للطلبات المفتوحة، نطاق الإسناد، حداثة الموقع، SLA، العمولات، حد العهدة [تخمين للقيم الافتراضية] |
| GET | `/delivery/tasks/:id` | tasks:read | الرمز ورابط التتبع (للمكتب فقط)، المراحل، إثبات التسليم، سبب الفشل |
| POST | `/delivery/tasks/:id/pod/approve` و`/reject` | tasks:write | قبول أو رفض صورة/توقيع (الرفض يحتاج `reason`) |
| POST | `/delivery/import` | tasks:write | `{legal_entity_id, customer_id?, branch_id?, orders[≤500]}`؛ `external_order_id` يمنع التكرار؛ يعيد created وduplicates وerrors لكل سطر |
| POST | `/delivery/auto-assign` | tasks:assign | `{task_ids?}` يسند الطلبات الجاهزة لأقرب مندوب في وردية مفتوحة بموقع حديث، ضمن النطاق والحد الأقصى |
| GET | `/delivery/exceptions` | tasks:read | متأخرة (الموعد أو SLA)، إثباتات بانتظار الموافقة، فاشلة لم تُرجع، رموز مقفلة، عهدة نقدية فوق الحد |
| GET | `/delivery/earnings?from&to` | reports:read | تسليمات وفاشلة لكل مندوب × العمولة، وCOD المحصّل (تقرير فقط) |
| GET | `/public/track/:token` | بلا دخول | صفحة المستلم: الحالة والمرحلة واسم الشركة والمنطقة، والرمز ما دام الطلب نشطًا، واسم المندوب الأول، وموقعه التقريبي فقط بعد الاستلام وأثناء الطريق. لا أرقام هواتف |

في `/driver/sync` أنواع إضافية: `milestone {code: at_pickup|picked_up|at_dropoff|returned_to_sender, lat?, lng?}`، و`pod {method: pin|photo|signature, pin?, file_key?, recipient_name?}`. الرمز الخاطئ يُرفض `wrong_pin` ويُقفل بعد 5 محاولات `pin_locked`. إكمال طلب له جوال مستلم يحتاج إثباتًا `proof_required` (حسب الإعداد). الفشل يقبل `reason_code` من: recipient_absent, wrong_address, recipient_refused, unreachable, damaged, cod_not_paid, customer_canceled, other. `GET /driver/tasks?include=returns` يضيف الطلبات الفاشلة التي لم تُرجع بعد.

## قطاع الخرسانة الجاهزة concrete@1 (القطاع 20)

طلب الصب يُقسّم إلى حمولات بسعة الخلاطة في الإعدادات (حمولات كاملة ثم الباقي). كل حمولة مهمة عادية بنوع `concrete@1` ورقم `REF-n` ونافذة من التحميل حتى عودة الخلاطة، ولها تذكرة في `ops.load_ticket`. حالة الطلب تُشتق من حمولاته: scheduled، in_progress، completed، canceled.

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET/PUT | `/concrete/settings?legal_entity_id=` | tasks:read / org:write | سعة الخلاطة، أقصى عمر للخرسانة وتنبيهه، الانتظار المجاني، زمن الوصول، زمن الدورة [تخمين للقيم الافتراضية] |
| GET | `/concrete/pours?from&to` | tasks:read | صبّات الفترة (افتراضيًا اليوم وغدًا) مع الإجماليات والحمولات المختصرة |
| POST | `/concrete/pours` | tasks:write | `{legal_entity_id, ref, customer_id?, site_id?, site{name, area, block, street, plot, lat, lng, contact_name, contact_phone}, mix_code, volume_m3, pour_rate_m3h, pump_required?, pump_asset_id?, scheduled_at, notes?}`؛ إعادة الإرسال بنفس ref تعيد الطلب نفسه |
| GET | `/concrete/pours/:id` | tasks:read | الطلب والحمولات (الحالة، الخلاطة، المرحلة، العمر، الانتظار، المصبوب والمرتجع) والخطة: الفاصل بين الخلاطات وعددها لصب مستمر (تقدير) |
| PATCH | `/concrete/pours/:id` | tasks:write | `{version, site_ready?, pump_asset_id?, notes?, site?, scheduled_at?}`؛ تغيير الموعد يعيد توقيت الحمولات غير المحمّلة |
| POST | `/concrete/pours/:id/adjust` | tasks:write | `{version, volume_m3, reason}` تعديل الكمية بموافقة العميل: تُعدّل أو تُضاف أو تُلغى الحمولات غير المحمّلة، ولا تقل عن المحمّل |
| POST | `/concrete/pours/:id/cancel` | tasks:write | `{version, reason}` يلغي الحمولات غير المحمّلة |
| GET | `/concrete/board` | tasks:read | كل خلاطة وحالتها: off، loading، on_road، waiting، pouring، returning، available، مع أرقام اليوم بتوقيت الشركة |
| GET | `/concrete/exceptions` | tasks:read | عمر الخرسانة فوق التنبيه، انتظار فوق المجاني، حمولات قريبة بلا خلاطة، مواقع متوقفة، مواقع بلا دبوس |
| GET | `/concrete/waiting?from&to` | reports:read | الانتظار لكل تذكرة موقّعة وإجماليات لكل عميل |
| GET | `/concrete/tasks/:id` | tasks:read | تذكرة الحمولة وطلب الصب وحدود العمر والانتظار وسبب الفشل |

الإسناد بالواجهة العامة `/tasks/:id/assign` مع `asset_id` الخلاطة. قيد تداخل المركبة يمنع إسناد خلاطة لحمولتين متداخلتين، وعند اكتمال الحمولة أو فشلها تُقصّر نافذتها حتى عودة الخلاطة.

في `/driver/sync`: `milestone {code: loaded|at_site|pour_start|pour_end}` بالترتيب (`stage_out_of_order`، `stage_already_recorded`)، و`loaded` يسجّل وقت الخلط في التذكرة. `ticket {poured_m3, returned_m3?, signed_by, file_key?}` بعد انتهاء الصب فقط؛ المصبوب والمرتجع لا يتجاوزان الحمولة (`quantity_exceeds_load`)، والتذكرة لا تُعدّل بعد التوقيع (`already_signed`، ومحمية في قاعدة البيانات). التوقيع يكتب `attributes.quantities = {m3, hour}` للفاتورة: الساعات = الانتظار بعد المجاني بالربع ساعة. الإكمال يحتاج التذكرة (`proof_required`)، والمراجعة كذلك. أسباب الفشل: site_not_ready, age_exceeded, rejected_by_site, truck_breakdown, pump_breakdown, customer_canceled, other (سبب من قطاع آخر يُرفض `invalid_reason`). `GET /driver/tasks` يضيف `ticket` للحمولات.

### اعتماد الثوابت (القطاع 20)

| الطريق | الصلاحية | ما يفعله |
|---|---|---|
| `GET /v1/concrete/settings?legal_entity_id` | `tasks:read` | القيم مع `approval.status`: `defaults_unverified` أو `unverified` أو `approved` (مع اسم الخبير ووقته) |
| `PUT /v1/concrete/settings` | `org:write` | كما كان، ما لم تُعتمد القيم؛ بعد الاعتماد 409 ويلزم اقتراح |
| `GET/POST /v1/concrete/settings/proposals`، `GET :id` | `tasks:read` / `org:write` | اقتراح بالقيم وسبب إلزامي (يُخزَّن الطقم كاملًا مع القيم السابقة والفروق `changes`)؛ اقتراح واحد منتظر لكل شركة قانونية |
| `POST /v1/concrete/settings/proposals/:id/approve {expert_name, note?}` | `constants:approve` | شخص غير المقترِح يعتمد فتسري القيم؛ 409 إن تغيّرت القيم منذ الاقتراح |
| `POST .../:id/reject {note}` و`.../:id/withdraw` | `constants:approve` / `org:write` | رفض بسبب، أو سحب من المقترِح |

الدور الجديد `expert` يملك `constants:approve` و`tasks:read` و`org:read` فقط. المنصة لا تضع القيم.

## قطاع توريد السائقين staffing@1 (القطاع 14)

طلب العميل يُوفَّر بتعيين سائقين عليه لفترات. كل يوم عمل في التعيين مهمة عادية بنوع `staffing@1` ورقم `REF-seq-YYYYMMDD` ونافذة الدوام بتوقيت الشركة (نهاية قبل البداية = دوام ليلي ينتهي في اليوم التالي)، مسندة للسائق إسنادًا حصريًا، ولها صف في `ops.staffing_shift`. تُولَّد المناوبات حتى 93 يومًا مقدمًا، و`POST /staffing/generate` يكمل الباقي (مهمة يومية في الإنتاج). حالة الطلب تُشتق: upcoming، active، ended، canceled.

| الطريقة | المسار | الصلاحية | الوصف |
|---|---|---|---|
| GET/PUT | `/staffing/settings?legal_entity_id=` | tasks:read / org:write | نطاق الموقع للحضور بالمتر، مهلة التأخير، تقريب الساعات (1، 5، 10، 15، 30، 60 دقيقة)، المستندات المطلوبة للأهلية [تخمين للقيم الافتراضية] |
| GET | `/staffing/requests?all=` | tasks:read | الطلبات السارية والقادمة (أو كلها) مع عدد المعيّنين الآن |
| POST | `/staffing/requests` | tasks:write | `{legal_entity_id, customer_id, ref, site_id?, site{name, area, block, street, notes, lat, lng, contact_name, contact_phone}, worker_kind: driver\|courier, with_vehicle?, headcount, starts_on, ends_on, shift_start, shift_end, work_days[0..6]?, bill_unit: hour\|day, notes?}`؛ نفس ref يعيد الطلب نفسه، والفترة سنة كحد أقصى |
| GET | `/staffing/requests/:id` | tasks:read | الطلب والتعيينات مع أهلية كل سائق، ومناوبات أسبوع قبل اليوم وبعده |
| POST | `/staffing/requests/:id/cancel` | tasks:write | `{version, reason}` تنتهي التعيينات اليوم وتُلغى المناوبات القادمة غير المبدوءة |
| GET | `/staffing/requests/:id/candidates` | tasks:read | السائقون من النوع والشركة نفسيهما مع فحص المستندات للفترة والتعيين المتداخل إن وُجد |
| POST | `/staffing/requests/:id/placements` | tasks:assign | `{worker_id, asset_id?, starts_on?, ends_on?}`؛ يُرفض غير المؤهل (409 مع التفاصيل) والطلب المكتمل العدد والتعيين المتداخل للسائق (قيد في قاعدة البيانات)، ويولّد المناوبات |
| POST | `/staffing/placements/:id/end` | tasks:assign | `{reason, end_on?}` يقصّر التعيين ويلغي المناوبات بعده، أو يزيله إن لم يبدأ |
| POST | `/staffing/generate` | tasks:assign | يولّد المناوبات الناقصة للتعيينات السارية |
| POST | `/staffing/shifts/:id/replace` | tasks:assign | `{worker_id, asset_id?}` بديل مؤهل لليوم؛ يُحفظ السائق الأصلي |
| POST | `/staffing/shifts/:id/absent` | tasks:write | `{reason?}` غياب بلا بديل: تُلغى المناوبة |
| GET | `/staffing/board?from&days` | tasks:read | لكل طلب ولكل يوم: المطلوب والمغطى ومن حضر والغياب والبدلاء، ومؤشرات اليوم |
| GET | `/staffing/exceptions` | tasks:read | لم يحضر بعد المهلة، مناوبات قريبة بلا سائق، حضور أبعد من النطاق، مستندات تنتهي، طلبات تنتهي خلال أسبوع، اعتراضات مفتوحة |
| GET | `/staffing/timesheet?from&to&request_id` | tasks:read | أيام العمل بالحضور والانصراف والساعات والحالة والاعتراض (حتى 93 يومًا) |
| POST | `/staffing/approve` | tasks:write | `{task_ids}` اعتماد المكتب نيابة عن العميل؛ يُتخطى المعترض عليه وغير المكتمل |
| POST | `/staffing/disputes/:id/resolve` | tasks:write | `{resolution, hours?}` الساعات المتفق عليها تحل محل المسجّلة (بلا ساعات للفوترة باليوم) |

بوابة العميل: `GET /portal/staffing` طلباته والمعيّنون بالاسم الأول وحالة الرخصة فقط وأيام آخر 31 يومًا، و`POST /portal/staffing/approve {task_ids}`، و`POST /portal/staffing/dispute {task_id, reason}` (اعتراض مفتوح واحد لكل يوم؛ يبقى اليوم خارج الفاتورة حتى يُحل). `GET /portal/tasks` لا يعرض مناوبات التوريد.

في `/driver/sync`: `milestone {code: check_in|check_out}`؛ الحضور بعد القبول ويفتح قبل بداية الدوام بساعتين (`too_early`) ويسجّل بُعده عن الموقع إن أُرسل الموقع، والبدء `in_progress` يحتاج الحضور، والانصراف يحتاج الحضور، والإكمال يحتاج الانصراف (`proof_required`). الإكمال يكتب `attributes.quantities = {hour}` (الوقت من الحضور للانصراف مقرّبًا) أو `{day: 1}`. أسباب المغادرة المبكرة: sick, vehicle_breakdown, sent_home_by_customer, other. `GET /driver/tasks` يعرض مناوبات التوريد التي تبدأ خلال 36 ساعة فقط. اعتماد العميل (أو المكتب) = المراجعة، ثم الفاتورة بسعر "ساعة" أو "يوم" في عقد العميل لنوع `staffing@1`.


أفق المناوبات: تُولَّد 93 يومًا مقدمًا، ومهمة خلفية كل 6 ساعات تمدّد التعيينات السارية (حتى نهايتها) دون تكرار اليوم. `GET /v1/staffing/horizon` (`tasks:read`) يعرض لكل تعيين آخر يوم له مناوبة والهدف و`behind`.

## قطاع الأسطول الداخلي internal@1 (القطاع 21)

طلب المركبة يمر بـ `pending → approved|rejected → allocated → in_use → returned` أو `canceled`. التخصيص ينشئ مهمة `internal@1` بمرجع الطلب وحجزًا حصريًا للمركبة (والسائق إن وُجد) طوال الفترة، فقيود الإسناد نفسها تمنع الحجز المزدوج مع أي قطاع. الإسناد بلا سائق (قيادة ذاتية) مسموح: `assignment.worker_id` اختياري بشرط وجود مركبة.

| الطريق | الصلاحية | ما يفعله |
|---|---|---|
| `GET/PUT /v1/internal/settings` | `tasks:read` / `org:write` | الموافقة، الاعتماد التلقائي حتى N ساعة، سعر الكم وساعة السائق، مهلة الإرجاع، ساعات الدوام |
| `GET /v1/internal/departments`، `POST`، `PATCH :id` | `vehicle_requests:own` / `org:write` | الإدارات ومراكز التكلفة والمدير |
| `GET /v1/internal/my` | `vehicle_requests:own` | إدارتي، طلباتي، وطلبات إداراتي بانتظار قراري |
| `POST /v1/internal/requests` | `vehicle_requests:own` | طلب جديد؛ يُعتمد تلقائيًا إن أوقفت السياسة الموافقة أو كان المشوار قصيرًا أو الطالب مدير الإدارة |
| `POST /v1/internal/requests/:id/decide` | مدير الإدارة أو `tasks:assign` | `{version, approve, note}`؛ الرفض يحتاج سببًا |
| `POST /v1/internal/requests/:id/cancel` | الطالب أو `tasks:write` | قبل التسليم؛ يلغي المهمة ويحرر الحجز |
| `GET /v1/internal/requests?status=open` و`/:id` | `tasks:read` (أو الطالب والمدير) | القائمة والتفاصيل |
| `GET /v1/internal/requests/:id/options` | `tasks:assign` | المركبات والسائقون المتاحون للفترة |
| `POST /v1/internal/requests/:id/allocate` | `tasks:assign` | `{version, asset_id, driver_worker_id?}` |
| `POST /v1/internal/requests/:id/handover` و`/return` | `tasks:write` | `{version, odometer_km, fuel?, note?}` (الوقود بالثُمن 0–8)؛ الإرجاع ينهي الحجز الآن |
| `GET /v1/internal/board?date=` | `tasks:read` | مركبات اليوم وحجوزاتها وحالتها الآن |
| `GET /v1/internal/exceptions` | `tasks:read` | بلا مركبة، لم تُستلم، تأخر الإرجاع، تنتظر القرار، خارج الدوام |
| `GET /v1/internal/who?asset_id&at` | `tasks:read` | من كان معه المفتاح وقت المخالفة (المشوار ثم وردية السائق) |
| `GET /v1/internal/costs?from&to` | `reports:read` | لكل إدارة: المشاوير، الكم، ساعات السائق، التكلفة، المصروفات المعتمدة أثناء المشوار، الإجمالي |

تطبيق السائق (مشوار مع سائق): `task_status accepted` ← `milestone vehicle_out {odometer_km, fuel?}` ← `in_progress` ← `milestone vehicle_back {odometer_km, fuel?}` ← `completed`. أسباب الرفض الجديدة: `odometer_required`، `odometer_too_low`، `vehicle_booked`. مشوار يتعذّر في الطريق يبقى «مع الموظف» حتى يسجّل المكتب الإرجاع، والمهمة تبقى فاشلة.

### المفاتيح وتحميل التكلفة الشهري

| الطريق | الصلاحية | ما يفعله |
|---|---|---|
| `GET /v1/internal/keys?asset_id&status` | `tasks:read` | المفاتيح بحاملها وموعد إرجاعها و`overdue` |
| `POST /v1/internal/keys {asset_id, label, tag?}` | `fleet:write` | تسجيل مجموعة مفاتيح (التسمية فريدة لكل مركبة) |
| `POST /v1/internal/keys/:id/issue {request_id \| worker_id \| holder_name, due_back_at?}` | `tasks:write` | مع `request_id`: الحامل سائق المشوار أو الطالب، والموعد نهاية الحجز، ويعود المفتاح تلقائيًا عند إرجاع المركبة |
| `POST .../:id/return`، `/lost {note}`، `/found`، `/retire {note}` | `tasks:write` (`retire`: `fleet:write`) | حركات المفتاح |
| `GET /v1/internal/keys/:id/movements` | `tasks:read` | السجل (إضافة فقط) |
| `GET /v1/internal/chargebacks?month=YYYY-MM` | `reports:read` | كشف الشهر لكل إدارة مع الميزانية والفرق والحالة |
| `POST /v1/internal/chargebacks {month}` | `billing:write` | حساب المسودة (أو إعادته)؛ الإدارات المعتمدة لا تتغيّر |
| `POST /v1/internal/chargebacks/approve {month}` | `billing:write` | بعد انتهاء الشهر فقط؛ المعتمد مقفل في قاعدة البيانات |

`monthly_budget` اختياري على الإدارة، و`GET /internal/exceptions` يضيف `keys_overdue`.

## قطاع التوزيع الذاتي distribution@1 (القطاع 29)

المسار يمر بـ `planned → loaded → out → back → settled` أو `canceled`. المسار مهمة `distribution@1` (`attributes.kind = route`) بإسناد حصري للمركبة والسائق لنافذة اليوم (افتراضيًا 06:00–18:00 بتوقيت الشركة)، وكل توقف مهمة (`kind = stop`، مرجعها `DR-n-seq`) بإسناد للسائق غير حصري. الكميات حتى 3 منازل عشرية، والمبالغ بالدينار حتى 3 منازل.

| الطريق | الصلاحية | ما يفعله |
|---|---|---|
| `GET/POST /v1/distribution/products`، `PATCH :id` | `tasks:read` / `tasks:write` | الأصناف: `sku` فريد لكل شركة، الاسم، الوحدة (piece, carton, crate, kg, liter, bag)، السعر |
| `POST /v1/distribution/routes` | `tasks:assign` | `{legal_entity_id, route_date, asset_id, driver_worker_id, start_time?, end_time?, stops:[{name, customer_id?, address?, payment?, items:[{sku, qty}]}]}`؛ 409 إن كانت المركبة أو السائق محجوزين ذلك اليوم |
| `GET /v1/distribution/routes?date=` و`/:id` | `tasks:read` | القائمة، والتفاصيل بالتوقفات وقائمة التحميل والمطابقة وفرق النقد |
| `POST /v1/distribution/routes/:id/cancel` | `tasks:assign` | قبل الانطلاق فقط (`planned` أو `loaded`)، مع سبب |
| `POST /v1/distribution/routes/:id/settle` | `billing:write` | `{version, cash_received, note?}` بعد العودة؛ الملاحظة إلزامية إن خالف المستلَم المحصَّل |
| `POST /v1/distribution/stops/:taskId/proof` | `tasks:write` | المكتب يسجّل التوقف نيابة عن السائق: `{delivered, returned?, cash_collected?, received_by?}` أو `{closed_reason}` |
| `GET /v1/distribution/board?date=` | `tasks:read` | مسارات اليوم وتقدّمها |
| `GET /v1/distribution/exceptions` | `tasks:read` | لم تُراجع الحمولة، متأخر، لم يُسوَّ، فرق نقد، تسليم ناقص، توقف متعذّر، مرتجعات |
| `GET /v1/distribution/report?from&to` | `reports:read` | لكل مسار في الفترة: التوقفات المنجزة والمتعذّرة، الكم، قيمة المخطط والمسلَّم والمرتجع، النقد المستحق والمحصّل، مع المجاميع |

تطبيق السائق: على المسار `task_status accepted` ← `milestone load_checked {odometer_km}` ← `in_progress` (فتنتقل التوقفات إلى «مقبولة») ← نوع عملية جديد `stop {task_id, delivered, returned?, cash_collected?, received_by?}` أو `{closed_reason}` لكل توقف ← `milestone route_back {odometer_km}` (بعد إغلاق كل التوقفات) ← `completed`. لا يُرسل `task_status` على مهمة التوقف. أسباب الرفض الجديدة: `route_not_started`، `stop_already_recorded`، `item_not_planned`، `quantity_exceeds_plan`، `cash_required`، `stops_open`. أسباب التعذّر: shop_closed, refused, no_cash, no_space, vehicle_breakdown, other.

### الدُفعات وتواريخ الصلاحية

| الطريق | الصلاحية | ما يفعله |
|---|---|---|
| `GET /v1/distribution/batches?sku&status&expiring_within` | `tasks:read` | الدُفعات بالأيام المتبقية (بتاريخ الشركة المحلي) |
| `POST /v1/distribution/batches {product_id, batch_no, expiry_date, produced_on?, qty?}` | `tasks:write` | رقم الدفعة فريد لكل صنف |
| `POST /v1/distribution/batches/:id/recall {reason}` | `tasks:write` | استدعاء نهائي |
| `GET /v1/distribution/batches/:id/trace` | `tasks:read` | كل توقف حمل الدفعة: المخطط والمسلَّم والعميل، والمنتظر |

الأصناف: `track_batches` (يلزم `batch` في بند المسار) و`min_shelf_days`. عند التخطيط يأخذ البند تاريخ صلاحية الدفعة، ويُرفض المنتهي قبل يوم المسار والأقصر من الحد (400) والمستدعى (409). `GET /distribution/exceptions` يضيف `batches_expiring` (7 أيام) و`recalled_loaded`.

## قطاع الشحن والنقل البري freight@1 (القطاع 2)

أمر النقل مهمة واحدة `freight@1` مع بوليصة في `ops.freight_shipment`. موعد التحميل وموعد التسليم هما نافذة المهمة، فالإسناد الحصري يحجز الشاحنة والسائق للرحلة. النشاط `freight` يُفعَّل من الإعدادات.

| الطلب | الوصف |
|---|---|
| `GET/PUT /v1/freight/settings?legal_entity_id=` | الانتظار المجاني عند كل طرف (افتراضي 120 دقيقة [تخمين]) ونسبة فرق الوزن المسموحة (2%) |
| `GET/POST /v1/freight/carriers`، `PATCH /v1/freight/carriers/:id` | الناقلون من الباطن |
| `GET /v1/freight/shipments?from&to&status=open\|done\|failed\|canceled` | الشحنات حسب موعد التحميل |
| `POST /v1/freight/shipments` | أمر نقل: `waybill_no`، `customer_id`، `mode` ftl/ltl، `cargo {description, packages, weight_kg, volume_m3}`، `pickup`، `dropoff`، `pickup_at`، `deliver_by`، `planned_km`، `bill_unit` trip/km/ton. نفس البوليصة مرة أخرى تعيد نفس الشحنة |
| `GET /v1/freight/shipments/:id` | الشحنة ومراحلها والمصاريف واختلاف الوزن |
| `POST /v1/freight/shipments/:id/plan` | المقطورة `trailer_asset_id`، أو ناقل `carrier_id` مع `carrier_cost` (يحتاج المهمة بلا سائق). الشاحنة والسائق بـ `POST /v1/tasks/:id/assign` |
| `POST /v1/freight/shipments/:id/carrier-delivered` | المكتب يسجل تسليم رحلة الناقل: `received_by`، `delivered_weight_kg` |
| `POST /v1/freight/shipments/:id/expenses` | مصروف رحلة (fuel، tolls، parking، other) يدخل التسوية |
| `GET /v1/freight/shipments/:id/settlement` | الإيراد من عقد العميل ناقص كلفة الناقل والمصاريف = الربح (تقديري قبل التسليم) |
| `GET /v1/freight/report?from&to` | ربح كل رحلة والمؤشرات: كلفة الكيلومتر، ربح الرحلة، في الموعد، استغلال الحمولة (يحتاج `capacity.kg` للشاحنة)، ساعات الانتظار |
| `GET /v1/freight/exceptions` | بلا تخطيط خلال 24 ساعة، متأخرة، انتظار بعد الوقت المجاني، اختلاف وزن |

تطبيق السائق: المراحل `at_pickup` → `loaded` (مع `weight_kg` و`seal_no` اختياريين) → بدء الرحلة → `at_dropoff` → `unloaded` (يلزم `received_by`، و`weight_kg` اختياري). البدء يحتاج `loaded` والإكمال يحتاج `unloaded`. عند الإكمال تُكتب الكميات: `trip: 1` أو `km` المخطط أو `ton` من الوزن المسلَّم، و`hour` للانتظار بعد الوقت المجاني عند كل طرف بربع الساعة. أسباب التعثر: truck_breakdown، refused_by_consignee، weight_mismatch، cargo_damaged، address_not_found، cargo_not_ready، customer_canceled، other.

## قطاع التوزيع الغذائي والتبريد coldchain (القطاع 3)

يبني على مسارات التوزيع (`distribution@1`): النشاط `coldchain` يفتح «التوزيع اليومي» و«سلسلة التبريد» حتى بدون نشاط التوزيع. المسار يحمل فئة الحرارة ونطاقها، والتوقف نافذة تسليم، والصنف تاريخ صلاحية.

| المسار | الوصف |
|---|---|
| `POST /v1/distribution/routes` | حقول إضافية: `temp_class` (`ambient`، `chilled`، `frozen`)، `temp_min` و`temp_max` (الافتراضي مبرد 0° إلى 5° ومجمد -25° إلى -18° [تخمين])؛ التوقف `window_from` و`window_to` بصيغة HH:MM بتوقيت الكيان؛ الصنف `expiry` |
| `POST /v1/distribution/routes/:id/temps` | قراءة حرارة `{reading_c, source: manual\|device\|external, device_ref, recorded_at?, stop_task_id?, note?}`؛ رقم الجهاز مطلوب لغير اليدوي. القراءات لا تُعدَّل ولا تُحذف |
| `POST /v1/driver/sync` op `temp` | `{task_id: مهمة المسار, reading_c, stop_task_id?}` بعد قبول المسار؛ op `stop` يقبل `damaged: {sku: qty}` |
| `GET /v1/coldchain/exceptions` | قراءات خارج النطاق (7 أيام)، مسارات مبردة على الطريق بلا قراءة منذ 90 دقيقة [تخمين]، تسليمات خارج النافذة، أصناف تنتهي صلاحيتها في يوم المسار أو قبله، وتالف عند التسليم |
| `GET /v1/coldchain/report?from&to` | لكل مسار وإجمالي: الالتزام بالنافذة، قيمة المسلَّم والتالف والمرتجع، نسبة التلف = تالف ÷ (مسلَّم + تالف)، نسبة المرتجعات، توقفات في الساعة، ونسبة القراءات ضمن النطاق |

أسباب تعذر إضافية: `temp_out_of_range`، `expired`، `late_window`.

## قطاع البريد والشحن السريع courier (القطاع 4)

كل شحنة مهمة توصيل `delivery@1` واحدة (فيبقى الإسناد وتطبيق السائق ورمز المستلم والدفع عند الاستلام ورابط التتبع من قطاع التوصيل) مع بوليصة في `ops.courier_parcel`. النشاط `courier` يفتح «البريد السريع» و«مركز التوصيل». مبالغ الدفع عند الاستلام في دفاتر النواة (`billing.cod_collection` و`POST /v1/cod/payouts` للمرسل).

| المسار | الوصف |
|---|---|
| `GET/POST /v1/courier/hubs`، `PATCH /v1/courier/hubs/:id` | المحطات (رمز فريد مثل KWI)، مع عدد الشحنات الموجودة فيها |
| `POST /v1/courier/parcels` | حجز شحنة: `{legal_entity_id, customer_id? (المرسل), awb? (يُولَّد KW + 10 أرقام), service: express\|same_day\|next_day, pieces, weight_kg?, origin_hub_id?, dest_hub_id?, max_attempts? (3), recipient {name, phone}, dropoff {area, ...}, cod_amount?, delivery_fee?, notes?}`. الموعد: سريع 4 ساعات، نفس اليوم 23:59، اليوم التالي 23:59 من الغد بتوقيت الكويت [تخمين]. الدفع عند الاستلام يحتاج المرسل |
| `GET /v1/courier/parcels?q&hub_id&where` | قائمة بمكان كل شحنة (`at_hub`، `in_transit`، `with_driver`، `delivered`، `rto_done`) والمحاولات الفاشلة |
| `GET /v1/courier/parcels/:id أو :awb` | التفاصيل مع المسح في المحطات وأحداث المهمة (الفشل بسببه واسم المندوب) ورمز رابط التتبع |
| `POST /v1/courier/scans` | مسح دفعة `{hub_id, event: received\|sorted\|dispatched\|arrived\|returned\|rto_out, awbs[≤500], rto?, note?}`؛ نتيجة لكل بوليصة (`unknown_awb`، `closed`، `with_driver`، `awaiting_return`، `not_failed`، `not_rto`). «returned» بعد محاولة فاشلة يعيد المهمة لقائمة الإسناد ويزيد رقم المحاولة ما بقيت محاولات، وإلا (أو مع `rto: true`) يقرر الإرجاع للمرسل؛ «rto_out» يسجل تسليمها للمرسل |
| `GET /v1/courier/exceptions` | تجاوزت موعدها، راكدة في محطة بلا مسح منذ 24 ساعة [تخمين]، فشلت ولم تعد للمحطة، تنتظر الإرجاع للمرسل |
| `GET /v1/courier/report?from&to` | للشحنات المحجوزة في الفترة، حسب الخدمة والمرسل: نسبة التسليم، من أول محاولة، في الموعد، نسبة الإرجاع، COD المحصّل |

## قطاع المستودعات warehouse (القطاع 8)

مستودع للشركة أو تخزين لعملاء (3PL). الرصيد لا يُخزَّن: هو مجموع حركات `ops.wh_movement` (سجل لا يُعدَّل: استلام، التقاط، نقل، جرد). الصنف ملك عميل (`customer_id`) أو بضاعة الشركة، وكل مستند (استلام أو أمر صرف) لأصناف مالك واحد.

| المسار | الوصف |
|---|---|
| `GET/POST /v1/warehouse/warehouses` | المستودعات مع مواقعها (الإضافة تحتاج org:write) |
| `POST /v1/warehouse/warehouses/:id/locations` | `{codes[≤500], kind: storage\|pick\|dock\|quarantine}`؛ الرموز الموجودة تُتخطى |
| `GET/POST /v1/warehouse/items`، `PATCH /v1/warehouse/items/:id` | الأصناف: `sku` فريد لكل مالك، الوحدة، حد إعادة الطلب `min_qty`، و`track_expiry` (الصلاحية إلزامية عند الاستلام)، والمتوفر |
| `POST /v1/warehouse/receipts`، `GET` | إذن استلام `{warehouse_id, customer_id?, ref, lines[{item_id, qty, location_id, lot?, expiry?}], expected?[{item_id, qty}]}`؛ يعيد الفروق عن الإشعار |
| `GET /v1/warehouse/stock?warehouse_id&customer_id&item_id` | الرصيد لكل صنف وموقع ودفعة وصلاحية |
| `POST /v1/warehouse/moves` | نقل بين موقعين في المستودع نفسه (أقدم صلاحية أولًا من المصدر) |
| `POST /v1/warehouse/counts` | جرد موقع `{item_id, location_id, counted_qty, reason, lot?}`؛ الفرق يُسجل حركة بسببه |
| `POST/GET /v1/warehouse/orders`، `GET /orders/:id` | أمر صرف `{warehouse_id, customer_id?, ref, lines, ship_to?, due_at?}`؛ التفاصيل تعرض خطة الالتقاط المقترحة وما ينقص |
| `POST /orders/:id/pick` | التقاط بأقدم صلاحية أولًا (بلا صلاحية آخرًا، ثم الموقع الأصغر رصيدًا)، يتخطى الحجر والمنتهي، كله أو لا شيء (409 مع `short`) |
| `POST /orders/:id/ship` | `{delivery?: true}` ينشئ مهمة توصيل `delivery@1` لأسطولنا (يحتاج نشاط التوصيل أو البريد السريع، وجوال ومنطقة في `ship_to`) |
| `POST /orders/:id/cancel` | `{reason}`؛ الأمر المجموع تعود بضاعته لمواقعها |
| `GET /v1/warehouse/exceptions` | تحت حد الطلب، صلاحية منتهية أو خلال 30 يومًا [تخمين]، أوامر متأخرة (الموعد أو 24 ساعة [تخمين])، استلامات بفروق (7 أيام) |
| `GET /v1/warehouse/report?from&to` | لكل مالك: استلامات ووحدات مستلمة ومصروفة وفروق الجرد وأوامر مشحونة والالتزام بالموعد ومتوسط ساعات الشحن والمخزون والمواقع المشغولة الآن |

## قطاع شحن التجارة الإلكترونية ecommerce (القطاع 9)

المتجر عميل في `crm.customer` يُفعَّل كمتجر بإعدادات استلامه. يرسل طلباته عبر الـ API بمفتاح خاص، أو يُدخلها المكتب أو يستوردها من ملف. كل طلب يصبح بوليصة بريد سريع إن كان نشاط `courier` مفعّلًا، وإلا مهمة توصيل `delivery@1`. وإن كان المتجر يخزّن عندنا (ونشاط `warehouse` مفعّل) يصبح أمر صرف من مستودعه ثم يُشحن. مبالغ COD والفواتير تبقى في دفاتر النواة.

الحالة التي يراها المتجر: `received`، `processing` (يُجمع في المستودع)، `ready_to_ship`، `confirmed` (بانتظار السائق)، `out_for_delivery`، `delivered`، `failed`، `returning_to_store`، `returned_to_store`، `canceled`.

### واجهة المكتب `/v1/ecommerce`

| المسار | الوصف |
|---|---|
| `GET /merchants`، `PUT /merchants/:customerId` | المتاجر؛ الحفظ `{pickup{area,block,street,house,phone}, default_service: express\|same_day\|next_day, warehouse_id?, max_attempts 1-9, active}` (customers:write) |
| `GET/POST /merchants/:customerId/keys`، `POST /keys/:id/revoke` | مفاتيح API: المفتاح الكامل `fpk_<prefix>_<secret>` يظهر في رد الإنشاء فقط، ونخزّن بصمته SHA-256 |
| `GET /orders?customer_id&status&q`، `GET /orders/:id` | الطلبات (البحث برقم الطلب أو البوليصة أو الهاتف)؛ التفاصيل مع أحداث المهمة |
| `POST /orders` | `{customer_id, order}` أو `{customer_id, orders[≤500]}`؛ لكل سطر `created` أو `duplicate` أو `error` |
| `POST /orders/:id/cancel`، `POST /orders/:id/return` | `{reason}`؛ الإلغاء قبل خروج السائق (أو أمر صرف مفتوح أو مجموع)، والإرجاع بعد التسليم مهمة عكسية لعنوان المتجر |
| `GET /exceptions` | لم تُشحن بعد 24 ساعة [تخمين]، تعذر تسليمها، مرتجعات مفتوحة، ومبالغ COD المستحقة لكل متجر من الدفتر |
| `GET /merchants/:customerId/statement?from&to` | كشف المتجر: الطلبات ونتائجها وCOD المحصّل، وCOD عندنا الآن ناقص الفواتير غير المدفوعة = الصافي المستحق (billing:read) |

### واجهة المتجر `/v1/ecom/api` (الترويسة `X-Api-Key`)

| المسار | الوصف |
|---|---|
| `POST /orders` | `{external_id, recipient{name?, phone}, dropoff{area, block?, street?, house?}, items?[{sku?, name, qty}], cod_amount?, service?, pieces?, notes?}`؛ 201، أو 200 مع `duplicate: true` لنفس `external_id` |
| `GET /orders?since=<ISO>` | الطلبات التي تغيّرت منذ الوقت المحدد |
| `GET /orders/:external_id` | `{external_id, status, awb, tracking_url, attempt, fail_reason, cod_amount, cod_collected, return_status, created_at, updated_at, delivered_at}` |
| `POST /orders/:external_id/cancel`، `POST /orders/:external_id/return` | `{reason}` |

المفتاح الخاطئ أو الملغى، أو المتجر الموقوف، أو الشركة الموقوفة، أو إيقاف النشاط: 401. المتجر يرى طلباته فقط.

## قطاع النقل المدرسي school (القطاع 10)

خطوط تنقل الطلاب بين البيوت والمدرسة (`to_school` صباحًا، `from_school` ظهرًا) بحافلة وسائق ومشرفة. كل يوم تُولَّد رحلة: مهمة للسائق والحافلة (`SC-<code>-<yyyymmdd>`) ومهمة للمشرفة (`…-A`)، حجز حصري للنافذة.

| الطريقة | المسار | الوصف |
|---|---|---|
| GET/POST | `/school/routes` | الخطوط؛ الإنشاء يتطلب `school_name`، `code`، `direction`، `depart_time`، `stops`، واختياريًا `asset_id`، `driver_worker_id`، `attendant_worker_id` (supervisor) |
| PATCH | `/school/routes/:id` | تعديل بالنسخة `version` |
| GET/POST | `/school/routes/:id/students` | الطلاب (حتى 100): `name`، `grade`، `stop_seq`، `guardian_phone` إلزامي، `handover` افتراضيًا للروضة والصفوف 1-3 [تخمين] |
| PATCH | `/school/students/:id` | تعديل الطالب أو إيقافه |
| GET/POST | `/school/absences` | بلاغ غياب مسبق: `student_id`، `date`، `scope` (both، to_school، from_school)، `reported_by` |
| DELETE | `/school/absences/:id` | سحب بلاغ ليومه لم يمضِ |
| POST | `/school/trips/generate` | `{date, route_ids?}` لا يكرر؛ يتخطى بسبب (no_vehicle، no_driver، vehicle_booked، driver_booked، attendant_booked …) |
| GET | `/school/trips?date=` ، `/school/trips/:id` | الرحلات وكشف الطلاب بحالة كل طالب (waiting، on_board، dropped، absent، excused) |
| POST | `/school/trips/:id/mark` | تسجيل المكتب: `student_id`، `event` (boarded، absent، dropped)، `received_by` |
| POST | `/school/trips/:id/cancel` | إلغاء الرحلة ومهمة المشرفة |
| GET | `/school/exceptions?date=` | طلاب باقون في حافلة (`left_on_board`)، تأخر الانطلاق، بلا مشرفة، خطوط بلا رحلة، فوق السعة، غياب بلا بلاغ 3 رحلات |
| GET | `/school/report?from=&to=` | لكل مدرسة: الرحلات، في الموعد، المنقولون، الغياب، البلاغات |

من التطبيق: عملية `student` في `/driver/sync` (`student_id`، `event`، `received_by`) من السائق أو المشرفة. النزول بعد الصعود فقط (`not_on_board`)، والطفل المسلَّم في رحلة العودة يحتاج اسم المستلم (`receiver_required`). لا تُغلق الرحلة وفيها طالب (`students_on_board`) أو طالب متوقع لم يُسجَّل (`students_unmarked`).

## قطاع نقل الموظفين shuttle (القطاع 11)

الخط ينقل موظفي عميل (أو موظفي الشركة) بين السكن والعمل. لكل خط اتجاه (`to_work` أو `from_work`)، وموعد انطلاق، ومدة، وأيام تشغيل (أيام ISO، والافتراضي من الأحد إلى الخميس)، ومحطات مرتبة بالدقائق بعد الانطلاق، وحافلة وسائق افتراضيان، وركاب. كل يوم تشغيل تُولَّد رحلة لكل خط: مهمة `shuttle@1` تحجز الحافلة والسائق حصريًا لنافذة الرحلة. السائق يسجّل صعود كل راكب أو غيابه، وهذا سجل لا يُعدَّل، وآخر تسجيل هو المعتمد.

| المسار | الوصف |
|---|---|
| `GET/POST /v1/shuttle/routes`، `PATCH /routes/:id` | `{legal_entity_id, code, name, customer_id?, direction, depart_time HH:MM, duration_min, days[], stops[{name, area?, lat?, lng?, offset_min}], capacity?, asset_id?, driver_worker_id?}`؛ التعديل يحتاج `version` |
| `GET/POST /routes/:id/riders`، `PATCH /riders/:id` | الركاب `{riders[≤200]: {name, staff_no?, phone?, stop_seq}}`؛ الرقم الوظيفي المكرر في الخط يُتخطى؛ الإيقاف بـ `active: false` |
| `POST /trips/generate` | `{date?, route_ids?}` يعيد `{created, existing, skipped[{code, reason}]}`. أسباب التخطي: `no_vehicle`، `no_driver`، `vehicle_booked`، `driver_booked`، `vehicle_out_of_service`، `driver_inactive`، `past` |
| `GET /trips?date&customer_id`، `GET /trips/:id` | الرحلات بعدد الصاعدين والغائبين، والتفاصيل مع المحطات وكشف الركاب |
| `POST /trips/:id/board` | تسجيل المكتب أو تصحيحه `{rider_id, event: boarded\|no_show}` |
| `POST /trips/:id/cancel` | `{reason}` قبل الانطلاق |
| `GET /exceptions?date` | رحلات لم تنطلق بعد 10 دقائق [تخمين]، خطوط تعمل اليوم بلا رحلة، فوق السعة، غياب 3 رحلات متتالية [تخمين] |
| `GET /report?from&to` | لكل عميل: الرحلات والمنفذة والملغاة، الانطلاق في الموعد، الركاب، الغياب، إشغال المقاعد |

السائق: تحمل `GET /v1/driver/tasks` حقل `shuttle {trip_id, riders[{id, name, staff_no, stop_seq, event}]}`. وفي `POST /v1/driver/sync` عملية جديدة `{type: 'board', task_id, rider_id, event}` تُقبل بعد قبول الرحلة وحتى انتهائها.

## قطاع التاكسي والليموزين taxi (القطاع 12)

حجوزات تاكسي الطلب والليموزين: كل حجز مهمة `TX-n-<محاولة>` تحجز سيارة من الفئة وسائقها من موعد الالتقاط لمدة `hold_min` (60 دقيقة افتراضيًا [تخمين])، وتتحرر السيارة عند النزول.

| الطريقة | المسار | الوصف |
|---|---|---|
| GET / PUT | `/taxi/cars` ، `/taxi/cars/:assetId` | سيارات الأسطول وفئاتها (sedan، suv، van، luxury) بصلاحية `fleet:write` |
| GET / PUT | `/taxi/tariffs` | تعرفة الفئة: `base`، `per_km`، `per_wait_min`، `min_fare` بصلاحية `billing:write` |
| GET / POST | `/taxi/bookings` | الحجوزات ليوم؛ الإنشاء: `passenger_name`، `passenger_phone`، `pickup`، واختياريًا `dropoff`، `pickup_at` (الآن)، `class`، `pax`، `flight_no`، `customer_id` (حساب شركة)، `fixed_fare` |
| GET | `/taxi/bookings/:id/candidates` | السيارات (من الفئة، والصالون تخدمه فئة أعلى) والسائقون المتاحون لوقت الحجز |
| POST | `/taxi/bookings/:id/assign` | `{asset_id, driver_worker_id}`؛ أخطاء `not_a_taxi`، `wrong_class`، `vehicle_booked`، `driver_booked` |
| POST | `/taxi/bookings/:id/record` | تسجيل المكتب: `km`، `wait_min`، `payment` (cash، card، account)، `fare` اختياري |
| POST | `/taxi/bookings/:id/fare` | تصحيح أجرة مشوار منتهٍ |
| POST | `/taxi/bookings/:id/cancel` | إلغاء |
| GET | `/taxi/exceptions` | بلا سيارة قبل الموعد بـ 30 دقيقة، سائق متأخر 10 دقائق، تعذّرت، بلا أجرة |
| GET | `/taxi/report?from=&to=` | الإجماليات بطريقة الدفع، والسائقون (النقد المطلوب تسليمه)، وحسابات الشركات، والفئات |

من التطبيق: معالم `tx_arrived` ثم `tx_picked` ثم `tx_dropped` مع `trip_km` و`payment` (أخطاء `payment_required`، `km_required` إلا بأجرة ثابتة، `no_account`). الأجرة = الثابتة أو فتحة العداد + الكيلومترات + الانتظار بعد 5 دقائق مجانية، بحد أدنى. «الراكب لم يحضر» (`passenger_no_show`) فقط بعد الوصول وانتظار 10 دقائق (`not_arrived`، `wait_more`).

## قطاع الحافلات السياحية tour (القطاع 13)

رحلات مجموعات لمكاتب السياحة والمدارس والشركات: رحلة `TR-n` لعميل، بعدد ركاب وبداية ونهاية (31 يومًا حدًا أقصى) وبرنامج وسعر وعربون. كل حافلة مهمة `TR-n-B<رقم>` تحجز الحافلة وسائقها حصريًا طوال الرحلة، وتتحرر الحافلة عند تسجيل العودة.

| الطريقة | المسار | الوصف |
|---|---|---|
| GET / POST | `/tours/trips` | الرحلات لفترة (`from`، `to`، افتراضيًا اليوم و30 يومًا)؛ الإنشاء: `customer_id`، `group_name`، `pax`، `start_at`، `end_at`، `pickup`، `destination`، واختياريًا `itinerary` ([{place, at, note}])، `cross_border`، `contact_name`، `contact_phone`، `price`، `deposit`، `notes` |
| GET | `/tours/trips/:id` | الرحلة بحافلاتها، والمقاعد، وعدد من في الكشف، والحالة (planned، ready، under_way، back، canceled)، والكيلومترات |
| GET | `/tours/trips/:id/candidates` | الحافلات والسائقون المتاحون طوال الرحلة، والمقاعد الناقصة |
| POST | `/tours/trips/:id/buses` | `{asset_id, driver_worker_id, seats?}`؛ المقاعد من `capacity.seats` للحافلة؛ أخطاء `not_a_bus`، `vehicle_booked`، `driver_booked` |
| POST | `/tours/trips/:id/buses/:taskId/release` | إلغاء حافلة قبل انطلاقها |
| GET / POST | `/tours/trips/:id/manifest` | كشف الركاب؛ POST يستبدله بـ `passengers` ([{name, id_no, nationality, phone, bus_seq}])؛ أخطاء `over_pax`، `id_required` لرحلات الحدود |
| POST | `/tours/trips/:id/cancel` | إلغاء رحلة لم تنطلق، وتُلغى حافلاتها |
| GET | `/tours/exceptions` | مقاعد ناقصة أو كشف حدود ناقص لرحلة تبدأ خلال 3 أيام، حافلة لم تنطلق بعد 15 دقيقة، عادت بركاب أقل، لم تعد بعد نهاية الرحلة |
| GET | `/tours/report?from=&to=` | الرحلات والركاب والحافلات وأيام الحافلات والكيلومترات والمبالغ والعربون، إجمالًا ولكل عميل |

من التطبيق: معلم `tr_boarded` ثم `tr_returned`، كلاهما مع `headcount` و`odometer_km` (أخطاء `headcount_required`، `odometer_required`، `over_seats`، `odometer_too_low`، و`note_required` إذا عاد عدد أقل بلا ملاحظة `note`). لا تنتهي المهمة قبل `tr_returned`.

## قطاع خدمات النفط والغاز oilgas (القطاع 18)

إدارة رحلات مقاولي النفط إلى مواقع الحقول. الموقع يحدد الوثائق الإلزامية للسائق والمركبة (من `core.document`)، وكون الموقع في منطقة H2S، وفترة البلاغ. كل رحلة خطة `JM-n` يعتمدها مدير الرحلات، ومهمة `JM-n-<محاولة>` تحجز المركبة والسائق من الانطلاق حتى `end_at`، وتتحرر المركبة عند الوصول.

| الطريقة | المسار | الوصف |
|---|---|---|
| GET / POST / PUT | `/oilgas/sites` ، `/oilgas/sites/:id` | المواقع: `code`، `name`، `field`، `customer_id`، `worker_docs`، `asset_docs` (من أنواع الوثائق، ومنها `h2s`، `defensive_driving`، `site_pass`، `hazmat`، `medical`، `site_sticker`)، `h2s_zone`، `checkin_min` |
| GET / POST | `/oilgas/journeys` | رحلات يوم؛ الإنشاء: `site_id`، `purpose` (crew، equipment، materials، water، waste، other)، `from_place`، `depart_at`، `eta_at`، واختياريًا `end_at` (الوصول + 4 ساعات)، `passengers`، `cargo`، `hazmat` |
| GET | `/oilgas/journeys/:id` | الخطة بحالتها (draft، approved، assigned، ready، en_route، arrived، done، failed، canceled)، وموعد البلاغ التالي، وآخر فحص للمركبة |
| POST | `/oilgas/journeys/:id/approve` | اعتماد مدير الرحلات؛ لا ينطلق السائق قبله |
| GET | `/oilgas/journeys/:id/candidates` | السائقون والمركبات المتاحون، مع الوثائق الناقصة أو المنتهية قبل نهاية الرحلة لكل منهم |
| POST | `/oilgas/journeys/:id/assign` | `{asset_id, driver_worker_id}`؛ أخطاء `driver_docs`، `vehicle_docs`، `over_seats`، `vehicle_booked`، `driver_booked`. الحمولة الخطرة تضيف وثيقة `hazmat` للسائق |
| POST | `/oilgas/journeys/:id/checkin` | بلاغ يسجله المكتب (لاسلكي أو هاتف) |
| POST | `/oilgas/journeys/:id/cancel` | إلغاء رحلة لم تنطلق |
| GET | `/oilgas/exceptions` | بلاغ فائت، تأخر عن الوصول المتوقع بـ 30 دقيقة، خطط تنطلق خلال ساعتين بلا اعتماد أو بلا مركبة، فحوص فيها خلل خلال 24 ساعة |
| GET | `/oilgas/report?from=&to=` | الرحلات والمنتهية وفي الوقت والمتأخرة والملغاة والركاب والحمولات الخطرة والبلاغات، إجمالًا ولكل موقع |

من التطبيق: `og_inspected` مع `checks` (tyres، brakes، lights، seat_belts، fire_extinguisher، first_aid، spill_kit، و`h2s_monitor` في منطقة H2S). الفحص الراسب يُحفظ ويُرفض بـ `inspection_failed`. بعده `og_departed` (يُرفض بـ `not_approved` قبل الاعتماد)، ثم `og_checkin` (يتكرر)، ثم `og_arrived`. لا تنتهي المهمة قبل `og_arrived`.

## قطاع الرافعات ورفعات المعدات cranes (القطاع 19)

يبني على تأجير المعدات: عقد تأجير الرافعة وأيام عملها وعدّاد الساعات من مسارات `/equipment` (متاحة لشركة فعّلت `equipment` أو `cranes`). لكل رافعة (`asset_type = crane`) جدول حمولة من المصنّع، ولكل رفعة خطة `LP-n` في يوم عمل من العقد.

| الطريقة | المسار | الوصف |
|---|---|---|
| GET | `/cranes/fleet` | الرافعات بمواصفاتها وجدولها وتاريخ انتهاء شهادة الفحص |
| PUT | `/cranes/fleet/:assetId` | `max_capacity_t`، `boom_m`، `wind_limit_ms` (افتراضي 9.8)، `chart` = `[{radius_m, capacity_t}]` بنصف قطر تصاعدي وحمولة لا تزيد؛ صلاحية `fleet:write` |
| GET / POST | `/cranes/lifts?date=` ، `/cranes/lifts` | الإنشاء: `hire_id`، `lift_date`، `lift_time`، `description`، `load_t` (مع أدوات الرفع)، `radius_m`، `rigger_worker_id`، `tandem`، `over_people`. الحمولة المقنّنة من الجدول عند نصف القطر أو الأكبر منه. أخطاء `no_chart`، `no_work_day`، `out_of_chart`، `over_capacity` (أكثر من 100%)، `crane_cert`، `operator_cert`، `rigger_cert` (وثائق `tpi_certificate`، `crane_operator`، `rigger_cert` سارية يوم الرفعة) |
| GET | `/cranes/lifts/:id` | الخطة بالاستخدام والحالة (planned، done، aborted، canceled) |
| POST | `/cranes/lifts/:id/approve` | اعتماد رفعة حرجة (75% فأكثر، أو مزدوجة، أو فوق أشخاص) |
| POST | `/cranes/lifts/:id/record` | المكتب يسجل `{event: done, wind_ms}` أو `{event: aborted, note}` |
| POST | `/cranes/lifts/:id/cancel` | `{reason}` لخطة لم تُنفذ |
| GET | `/cranes/exceptions` | حرجة اليوم أو غدًا بلا اعتماد، رفعات أيام سابقة مفتوحة، موقوفة، رافعات بلا جدول، شهادات منتهية أو تنتهي خلال 30 يومًا |
| GET | `/cranes/report?from=&to=` | الرفعات والمنفذة والموقوفة (وللرياح) والحرجة وأعلى استخدام وأثقل حمولة، إجمالًا ولكل عميل |

من التطبيق: مهام اليوم تحمل `lifts`. عملية مزامنة جديدة `{type: 'lift', lift_id, event: done|aborted, wind_ms, note}` أثناء العمل. الرفض: `lift_not_approved`، `wind_required`، `wind_too_high` (فوق حد الرافعة)، `abort_reason_required`، `lift_closed`، `unknown_lift`. لا يُسجَّل `work_end` ولا تكتمل المهمة وفيها رفعة مخططة (`lifts_open`).

## قطاع تأجير المعدات الثقيلة equipment (القطاع 16)

عقد التأجير يؤجّر معدة ثقيلة (رافعة، حفارة، شيول، رافعة شوكية، بلدوزر، مدحلة، جريدر) لعميل في موقعه، بمشغّل من عندنا (تأجير بمشغّل) أو بدونه (تأجير جاف)، بالساعة أو اليوم أو الشهر، مع حد أدنى يومي للساعات (الافتراضي 8 [تخمين]). كل يوم عمل في العقد (الافتراضي كل الأيام عدا الجمعة [تخمين]) مهمة `equipment@1`. في التأجير بمشغّل تحجز المهمة المعدة والمشغّل حصريًا لنافذة الدوام. المعدة لا تدخل عقدين متداخلين. المشغّل يسجّل عدّاد الساعات عند البدء والانتهاء، وساعات التوقف بسبب عطل من عندنا، واسم مشرف الموقع. المكتب يعتمد اليوم: الساعات المفوترة = الأكبر بين الساعات الفعلية والحد الأدنى ناقص ساعات العطل. سعر اليوم أو الشهر يحسب الدوام كاملًا ناقص العطل. السعر من عقد العميل.

| المسار | الوصف |
|---|---|
| `GET/POST /v1/equipment/hires` | `{legal_entity_id, customer_id, asset_id, operator_worker_id?, site{name?, area?, lat?, lng?, contact?, phone?}, starts_on, ends_on, shift_start, shift_end, work_days[], rate_unit hour\|day\|month, min_hours?, notes?}`. المدة 186 يومًا كحد أقصى. 409 إذا كانت المعدة أو المشغّل محجوزين |
| `GET /hires/:id` | العقد مع `work_days_list` (لكل يوم: المهمة والحالة والقراءات والساعات المعتمدة) |
| `POST /hires/:id/extend` | `{ends_on}` بعد النهاية الحالية |
| `POST /hires/:id/off-hire` | `{on, reason}` إنهاء مبكر، وتُلغى الأيام بعده |
| `POST /hires/:id/cancel` | `{reason}` قبل بدء أي يوم |
| `GET /days?date` | أيام العمل بقراءات العدّاد |
| `POST /days/:taskId/record` | تسجيل المكتب في التأجير الجاف أو تصحيحه `{meter_start, meter_end, downtime_hours?, signed_by?}` |
| `POST /days/:taskId/approve` | اعتماد الساعات المفوترة. اليوم المعتمد مقفل |
| `GET /fleet` | المعدات الثقيلة مع العقد الحالي |
| `GET /exceptions?date` | تأخر البدء أكثر من 30 دقيقة [تخمين]، أيام بلا مشغّل، أيام تنتظر الاعتماد، أيام بلا توقيع مشرف، عقود تنتهي خلال 3 أيام |
| `GET /report?from&to` | لكل عميل: الأيام والمعتمد والساعات الفعلية والتوقف والمفوتر. لكل معدة: نسبة الاستخدام |

المشغّل: مهمة `equipment@1` تحمل في `attributes` الحقول `hire_ref`، `machine_type`، `min_hours`، `work_date`. محطتا `work_start` و`work_end` في `POST /v1/driver/sync` تحتاجان `meter_hours`. وتقبل `work_end` أيضًا `downtime_hours` و`received_by` (مشرف الموقع، إلزامي). رموز الرفض: `meter_required`، `meter_too_low`، `meter_invalid`، `signer_required`.

## قطاع تأجير السيارات rental (القطاع 17)

عقد الإيجار يؤجّر سيارة لعميل (فرد أو شركة) لفترة، بسعر يومي أو أسبوعي أو شهري يدخله المكتب. العقد مهمة `rental@1` تحجز السيارة حصريًا من الاستلام إلى الإرجاع، فلا يحجزها قطاع آخر في الفترة نفسها. لكل عقد سائق أول (المستأجر) وحتى ثلاثة سائقين إضافيين، وكل الرخص يجب أن تكون سارية حتى موعد الإرجاع. الاستلام والإرجاع يسجّلان العدّاد والوقود (بالأثمان) والأضرار. عند الإرجاع تُحسب الرسوم: الأيام (كل 24 ساعة، واليوم الجديد يبدأ بعد ساعة سماح [تخمين])، والكيلومترات الزائدة عن المسموح، ونقص الوقود، والأضرار. العربون يُسجَّل فقط ويُخصم من الإجمالي. السعر الأسبوعي أو الشهري يحسب الأيام الباقية بالتناسب، ولا تتجاوز وحدة إضافية [تخمين].

| المسار | الوصف |
|---|---|
| `GET/POST /v1/rental/agreements` | `{legal_entity_id, branch_id?, customer_id, asset_id, drivers[{name, phone?, civil_id?, licence_no, licence_expiry}], pickup_at, return_due, rate_unit day\|week\|month, rate, km_per_day?, extra_km_rate?, fuel_rate?, deposit?, notes?}`. 400 `licence_expires`، و409 `vehicle_booked` |
| `GET /agreements/:id` | العقد مع مهام التوصيل والاستلام والمخالفات |
| `POST /agreements/:id/checkout` | التسليم في الفرع `{odometer_km, fuel?, damage?, at?}`. العدّاد لا يقل عن آخر قراءة. 409 `vehicle_still_out` إذا لم ترجع السيارة من عقد سابق |
| `POST /agreements/:id/checkin` | الإرجاع `{odometer_km, fuel?, damage?, damage_amount?, at?}` ويعيد الرسوم و`balance` (الإجمالي ناقص العربون) |
| `POST /agreements/:id/extend` | `{return_due}` إذا كانت السيارة غير محجوزة بعده والرخص سارية |
| `POST /agreements/:id/cancel` | `{reason}` قبل التسليم |
| `POST /agreements/:id/moves` | توصيل أو استلام بسائق `{kind: deliver\|collect, driver_worker_id, address, at?}`. يحجز السائق ساعة [تخمين] |
| `GET /fleet` | السيارات: مع من، وموعد الإرجاع، والحجز التالي |
| `GET/POST /fines`، `POST /fines/:id` | المخالفات `{asset_id, occurred_at, amount, fine_no?, description?}` تُطابَق مع العقد وقت المخالفة. الحالة: `open`، `charged`، `waived`، `paid_by_us` |
| `GET /exceptions?date` | متأخرة الإرجاع، حجوزات لم تُستلم بعد ساعة [تخمين]، الاستلام والإرجاع اليوم، توصيل تعذّر، مخالفات مفتوحة |
| `GET /report?from&to` | العقود المغلقة حسب العميل (أيام، كم، إيجار، كم زائد، وقود، أضرار، إجمالي)، واستغلال كل سيارة، والمخالفات |

السائق: مهمة `rental@1` من نوع `deliver` أو `collect` تحمل في `attributes` الحقول `rental_ref`، `plate_no`، `renter_name`، `renter_phone`، `address`. محطة `handover` (للتوصيل) أو `collected` (للاستلام) في `POST /v1/driver/sync` تُقبل أثناء المهمة، وتحتاج `odometer_km` و`fuel`. وتحتاج `handover` أيضًا `received_by`. وهي نفس التسليم والإرجاع في الفرع. إنهاء المهمة يحتاج المحطة. رموز الرفض: `odometer_required`، `odometer_too_low`، `receiver_required`، `vehicle_still_out`، `vehicle_booked`.

## قطاع الصيانة الفنية service (القطاع 22)

البلاغ (أمر عمل `WO-n`) يطلب من فني زيارة موقع عميل لإصلاح جهاز أو تركيبه أو صيانته. التخصصات: تكييف، كهرباء، سباكة، أجهزة منزلية، مصاعد، مولدات. موعد الاستجابة حسب الأولوية: عاجل 4 ساعات، عادي 24، منخفض 72 [تخمين]. كل زيارة مهمة `service@1` تحجز الفني (وسيارة إن وُجدت) حصريًا لنافذتها، وكل بلاغ فيه زيارة مفتوحة واحدة في الوقت نفسه. الفني يسجّل الوصول، ثم نتيجة الزيارة (`fixed` أُصلح، `follow_up` يحتاج زيارة أخرى، `not_fixed` لم يُصلح) مع وصف العمل والقطع المستخدمة واسم العميل. المكتب يغلق البلاغ بمبلغ العمالة والقطع. عقود الصيانة الدورية تولّد بلاغات وقائية قبل موعدها بأسبوع [تخمين].

حالة البلاغ تُحسب من زياراته: `new` بانتظار فني، `scheduled`، `on_site`، `follow_up`، `to_close`، `closed`، `canceled`.

| المسار | الوصف |
|---|---|
| `GET/POST /v1/service/jobs` | `{legal_entity_id, customer_id, site{name?, area, block?, street?, phone?}, category, kind? repair\|install\|preventive, priority? urgent\|normal\|low, problem, unit?{brand, model, serial, location}, due_by?}` |
| `GET /jobs/:id` | البلاغ مع الزيارات والقطع |
| `POST /jobs/:id/visits` | `{technician_worker_id, starts_at?, duration_min? (120 [تخمين]), asset_id?}`. 409 `technician_booked` أو `vehicle_booked` أو زيارة مفتوحة |
| `POST /visits/:taskId/record` | تسجيل المكتب من بطاقة العمل `{result, work_done, signed_by?, parts[{name, qty}], arrived_at?}` |
| `POST /jobs/:id/close` | `{labour_amount?, parts_amount?, outcome?}` بعد آخر زيارة |
| `POST /jobs/:id/cancel` | `{reason}` ما لم يكن الفني في الموقع |
| `GET /board?date` | زيارات اليوم والبلاغات بانتظار فني |
| `GET/POST /plans`، `POST /plans/:id/stop`، `POST /plans/generate` | عقد دوري `{customer_id, name, site, category, every_days 7-366, first_due, ends_on?, tasks_note?}`. التوليد `{date?}` يعيد `{created}` |
| `GET /exceptions` | تجاوز موعد الاستجابة بلا وصول، بلا فني، تحتاج زيارة أخرى، جاهزة للإغلاق، أعطال متكررة خلال 30 يومًا من إصلاح [تخمين] |
| `GET /report?from&to` | البلاغات، الوصول في الموعد، الإصلاح من أول زيارة، متوسط الاستجابة، العمالة والقطع، حسب الفني والتخصص |

الفني: تحمل مهمة `service@1` في `attributes` الحقول `job_ref`، `seq`، `category`، `priority`، `problem`، `unit`، `address`، `contact_phone`، `previous` (ملخص آخر الزيارات). في `POST /v1/driver/sync`: محطة `arrived`، ثم `work_done` مع `result` و`note` (ما تم من عمل) و`received_by` (اسم العميل) و`parts`. إنهاء المهمة يحتاج `work_done`. رموز الرفض: `result_required`، `work_required`، `signer_required`، `parts_invalid`.

## قطاع جمع النفايات والتنظيف waste (القطاع 23)

خطوط جمع ثابتة لكابسات النفايات. الخط له نوع نفايات (general، recyclable، construction، green، organic)، وموعد بدء ومدة، وأيام تشغيل (ISO 1-7)، ومردم افتراضي، وكابسة وسائق. نقاط الجمع مرتبة على الخط، لكل نقطة عميل وحاويات `bins` = `[{type, count}]` (bin_120، bin_240، bin_660، bin_1100، skip_6، skip_12، compactor، bag). كل يوم تشغيل تُولَّد جولة `WR-<الخط>-<التاريخ>` تحجز الكابسة والسائق حصريًا.

| الطريقة | المسار | الوصف |
|---|---|---|
| GET / POST / PATCH | `/waste/routes` ، `/waste/routes/:id` | الخطوط: `code`، `name`، `waste_type`، `start_time`، `duration_min`، `days`، `facility`، `asset_id`، `driver_worker_id`؛ التعديل بـ `version` |
| GET / POST | `/waste/routes/:id/points` | نقاط الخط؛ الإضافة: `name`، `area`، `customer_id`، `bins`، `note`، `lat`/`lng`، واختياريًا `seq` (وإلا في آخر الخط) |
| PATCH | `/waste/points/:id` | `bins`، `name`، `note`، `active` (إزالة النقطة تُغلق الفراغ في الترتيب) |
| POST | `/waste/runs/generate` | `{date}`: جولات اليوم للخطوط العاملة فيه؛ تُتخطى الخطوط بلا كابسة أو سائق أو نقاط، أو المحجوزة، أو التي مضى موعدها |
| GET | `/waste/runs?date=` ، `/waste/runs/:id` | الجولات بعدد النقاط المجموعة وغير المجموعة والحاويات والتذاكر والوزن؛ التفاصيل فيها كشف النقاط والتذاكر |
| POST | `/waste/runs/:id/visit` | المكتب يسجل أو يصحح نقطة: `{point_id, event: collected, bins}` أو `{point_id, event: missed, reason}` (no_access، bins_not_out، blocked، contaminated، other)؛ آخر تسجيل هو المعتمد |
| POST | `/waste/runs/:id/dump` | تذكرة ميزان: `ticket_no`، `net_kg`، `facility` |
| POST | `/waste/runs/:id/cancel` | `{reason}` لجولة لم تبدأ |
| GET | `/waste/exceptions?date=` | جولات لم تبدأ بعد 30 دقيقة، خطوط تعمل اليوم بلا جولة أو بلا كابسة أو سائق، نقاط لم تُجمع، ونقاط لم تُجمع في آخر جولتين |
| GET | `/waste/report?from=&to=` | الجولات والمكتملة والنقاط المجموعة وغير المجموعة والحاويات والتذاكر والأطنان، إجمالًا ولكل خط، والنقاط لكل عميل |

من التطبيق: مهمة الجولة تحمل `waste` (النقاط بحاوياتها وتسجيلها، وعدد التذاكر والوزن). عمليتا مزامنة: `{type: 'visit', point_id, event, bins, reason}` و`{type: 'dump', ticket_no, net_kg, facility}`، أثناء الجولة فقط. الرفض: `bins_required`، `bins_invalid` (أكثر من ضعف حاويات النقطة)، `miss_reason_required`، `unknown_point`، `ticket_required`، `weight_required`، `ticket_already_recorded`. لا تكتمل الجولة قبل تسجيل كل النقاط (`points_open`) ولا بلا تذكرة ميزان إن جُمعت نقطة (`dump_required`).

## قطاع أعمال المرافق utilities (القطاع 24)

أوامر عمل ميدانية لمقاولي شبكات الكهرباء والماء والاتصالات. أمر العمل (`UJ-n`) له شبكة (electricity، water، telecom)، ونوع عمل (outage، repair، connection، meter، inspection، excavation)، وأولوية تحدد آخر موعد للوصول من وقت البلاغ: طارئ ساعتان، عاجل 24 ساعة، مجدول 7 أيام [تخمين: يُطابق مع عقد كل عميل]. وفيه الموقع ورقم الأصل (مغذٍّ، محول، خط) وعدد المشتركين المتأثرين. أعمال الحفر (`needs_permit`، افتراضيًا لنوع excavation) تحتاج تصريح حفر ساريًا قبل العزل، وإعادة الطريق قبل الإغلاق. الفرقة (سيارة وقائد) تُحجز حصريًا للأمر. زمن الاستجابة من البلاغ إلى الوصول، وزمن الإصلاح من البلاغ إلى الإصلاح.

| الطريقة | المسار | الوصف |
|---|---|---|
| GET | `/utilities/jobs?date=` | أوامر اليوم وكل أمر مفتوح، الطارئ أولًا، مع `state` و`response_min` و`restore_min` و`breached` |
| POST | `/utilities/jobs` | `legal_entity_id`، `network`، `job_type`، `priority`، `reported_at` (ليس في المستقبل)، `area`، `description`، واختياريًا `customer_id`، `address`، `lat`/`lng`، `asset_ref`، `affected`، `duration_min` (30-1440، افتراضيًا 240)، `needs_permit`، `permit_no` و`permit_expires` |
| GET | `/utilities/jobs/:id` | الأمر مع الفرقة وأوقات المراحل وقائمة السلامة والنتيجة |
| PUT | `/utilities/jobs/:id/permit` | `{permit_no, permit_expires}`: يسجّل التصريح أو يجدده (ويحدّث بطاقة المهمة عند الفرقة) |
| POST | `/utilities/jobs/:id/assign` | `{worker_id, asset_id, start_at?}`: يحجز الفرقة من `start_at` (افتراضيًا الآن) لمدة الأمر؛ 409 `worker_booked` أو `vehicle_booked`؛ إعادة الإسناد تلغي المهمة السابقة |
| POST | `/utilities/jobs/:id/cancel` | `{reason}` قبل بدء العمل |
| GET | `/utilities/exceptions` | `response_breach` (تجاوزت موعد الوصول ولم تصل الفرقة)، `unassigned` (بلا فرقة وموعدها خلال ساعتين)، `permits` (حفر بلا تصريح أو ينتهي خلال يومين [تخمين])، `not_reinstated` (لم يُعد الطريق بعد 3 أيام من الإصلاح [تخمين])، `follow_up` (إصلاحات مؤقتة) |
| GET | `/utilities/report?from=&to=` | حسب يوم البلاغ: الأوامر والمغلقة وتجاوز الاستجابة ومتوسط الاستجابة والإصلاح ودقائق الانقطاع × المشتركين والإصلاحات المؤقتة، إجمالًا ولكل عميل ولكل شبكة (`key`) |

من التطبيق: مهمة `utilities@1` تحمل `kind: work_order` و`job_ref`، `network`، `job_type`، `priority`، `due_at`، `asset_ref`، `description`، `affected`، `needs_permit`، `permit_no`، `permit_expires`، `address`. المحطات أثناء `in_progress` وبالترتيب: `ut_arrived`، ثم `ut_isolated` مع `checks` (isolation، ppe، barriers، و`permit_on_site` للحفر؛ كلها `true`)، ثم `ut_restored` مع `result` (fixed، follow_up، not_fixed) و`note`، ثم `ut_reinstated` للحفر فقط. الرفض: `stage_out_of_order`، `permit_required`، `permit_expired`، `checks_required`، `checks_failed`، `result_required`، `not_required` (إعادة طريق لأمر بلا حفر). الإنهاء يحتاج `ut_restored` (`proof_required`) وللحفر `ut_reinstated` (`reinstatement_required`). أسباب التعذّر: vehicle_breakdown، no_access، permit_refused، materials_missing، site_unsafe، other. تُحرَّر الفرقة عند الإصلاح (أو عند إعادة الطريق للحفر).

## قطاع الحراسة والدوريات security (القطاع 25)

مواقع عملاء تُحرس بجولات تفتيش. الموقع (`code`) لعميل، وله نقاط تفتيش مرتبة لكل منها رمز `tag` مثبت في المكان (ملصق أو QR) يُدخله الحارس دليلًا على المرور، ومواعيد جولات `patrol_times` (HH:MM)، ومدة الجولة، وأيام التشغيل، وحارس افتراضي (`guard` أو `supervisor` أو `driver`)، وسيارة دورية اختيارية. كل موعد في يوم تشغيل تُولَّد له جولة `PT-<الموقع>-<التاريخ>-<HHMM>` تحجز الحارس (والسيارة) حصريًا. الرمز لا يُرسل للتطبيق.

| الطريقة | المسار | الوصف |
|---|---|---|
| GET / POST / PATCH | `/security/sites` ، `/security/sites/:id` | المواقع: `code`، `name`، `customer_id`، `area`، `address`، `lat`/`lng`، `patrol_times`، `duration_min` (10-480، افتراضيًا 60)، `days`، `guard_worker_id`، `asset_id`، `instructions`؛ التعديل بـ `version` |
| GET / POST | `/security/sites/:id/checkpoints` | النقاط؛ الإضافة: `name`، `tag` (3-24 حرفًا أو رقمًا أو -، يُحفظ بأحرف كبيرة، فريد في الموقع)، `note`، و`seq` اختياريًا |
| PATCH | `/security/checkpoints/:id` | `name`، `tag`، `note`، `active` |
| POST | `/security/patrols/generate` | `{date}`: جولات اليوم لكل موعد؛ تُتخطى المواعيد بلا حارس أو نقاط، أو التي مضت، أو المحجوز حارسها أو سيارتها |
| GET | `/security/patrols?date=` ، `/security/patrols/:id` | الجولات بعدد النقاط الممسوحة وغير المفحوصة والحوادث؛ التفاصيل فيها كشف النقاط والحوادث |
| POST | `/security/patrols/:id/scan` | المكتب يسجل أو يصحح نقطة: `{checkpoint_id, event: scanned}` أو `{checkpoint_id, event: skipped, reason}` (no_access، locked، unsafe، other) |
| POST | `/security/patrols/:id/cancel` | `{reason}` لجولة لم تبدأ |
| GET / POST | `/security/incidents` | الحوادث (`?open=1`، `?site_id=`)، العالية أولًا؛ التسجيل من المكتب: `site_id`، `category` (intrusion، theft، fire، damage، suspicious، medical، safety، other)، `severity` (low، medium، high)، `description`، `occurred_at` |
| POST | `/security/incidents/:id/close` | `{note}`: ما الذي تم؛ 409 إن كان مغلقًا |
| GET | `/security/exceptions?date=` | جولات لم تبدأ بعد 15 دقيقة [تخمين]، مواقع تعمل بلا حارس أو نقاط، نقاط لم تُفحص، نقاط لم تُفحص في آخر 3 جولات [تخمين]، والحوادث المفتوحة |
| GET | `/security/report?from=&to=` | الجولات والمكتملة والمتأخرة والنقاط والممسوحة والتغطية % والحوادث (العالية والمفتوحة)، إجمالًا ولكل موقع، والحوادث حسب النوع |

من التطبيق: مهمة `security@1` تحمل `kind: patrol` و`site_code`، `site_name`، `slot`، `checkpoints`، `instructions`، `address`، و`security` (النقاط بتسجيلها وعدد الحوادث). عمليتا مزامنة أثناء الجولة: `{type: 'scan', checkpoint_id, event, tag, reason, lat, lng}` و`{type: 'incident', category, severity, note (الوصف), lat, lng}`. الرفض: `tag_required`، `tag_mismatch`، `skip_reason_required`، `unknown_checkpoint`، `category_required`، `description_required`. لا تكتمل الجولة قبل تسجيل كل النقاط (`checkpoints_open`). أسباب التعذّر: site_closed، guard_unwell، vehicle_breakdown، emergency_elsewhere، other.

## قطاع مكافحة الحشرات والقوارض pest (القطاع 26)

سجل المبيدات: لكل مبيد المادة الفعالة ورقم التسجيل لدى الجهة المختصة والوحدة (ml، l، g، kg، unit) ومدة منع الدخول بالساعات. أمر المكافحة (`PC-n`) لعميل: نوع المنشأة (home، restaurant، office، warehouse، hospital، school، other)، والآفات (cockroaches، ants، rodents، termites، bedbugs، mosquitoes، flies، birds، scorpions_snakes، other)، والخدمة (spray، gel، bait، fumigation، inspection)، والموعد والمدة، والضمان بالأيام (افتراضيًا 30 [تخمين])، والعقد الدوري `repeat_days` (7-365). الفني يجب أن يحمل وثيقة `pesticide_license` سارية يوم الزيارة.

| الطريقة | المسار | الوصف |
|---|---|---|
| GET / POST / PATCH | `/pest/products` ، `/pest/products/:id` | سجل المبيدات: `name`، `active_ingredient`، `registration_no`، `unit`، `reentry_hours` (0-72)؛ التعديل بـ `version`، و`active: false` يخفيه من قائمة الفني |
| GET | `/pest/jobs?date=` | أوامر اليوم وكل أمر سابق مفتوح، مع `state` (open، assigned، en_route، on_site، treated، done، failed، canceled) |
| POST | `/pest/jobs` | `legal_entity_id`، `customer_id`، `premises`، `service`، `pests`، `area`، `scheduled_at`، واختياريًا `address`، `lat`/`lng`، `contact_phone`، `duration_min` (افتراضيًا 90)، `warranty_days`، `repeat_days`، `notes` |
| GET | `/pest/jobs/:id` | الأمر مع `applications` (المبيد ورقم تسجيله والكمية والمكان) و`callbacks` و`reentry_at` و`next_ref` |
| POST | `/pest/jobs/:id/assign` | `{worker_id, asset_id?, start_at?}`؛ 409 `license_required` (بلا ترخيص ساري يوم الزيارة) أو `technician_booked` أو `vehicle_booked`؛ المهمة تحمل قائمة المبيدات الفعالة |
| POST | `/pest/jobs/:id/callback` | `{reason, scheduled_at}` لأمر مغلق: أمر تابع، و`in_warranty` إن كان خلال مدة الضمان من العلاج |
| POST | `/pest/jobs/:id/cancel` | `{reason}` قبل بدء الزيارة |
| GET | `/pest/exceptions` | `unassigned` (بلا فني وموعدها خلال 24 ساعة)، `overdue`، `callbacks` المفتوحة، `high_infestation` (آخر 30 يومًا)، `license_missing` (فني بلا ترخيص يوم زيارته في الأيام السبعة القادمة)، `unregistered_products` |
| GET | `/pest/report?from=&to=` | حسب يوم الزيارة: الأوامر والمغلقة وإعادات الزيارة (وضمنها الضمان) ونسبتها والإصابات الشديدة، وحسب الآفة ونوع المنشأة (`key`)، وكميات كل مبيد وعدد أوامره |

من التطبيق: مهمة `pest@1` تحمل `kind: pest_job` و`job_ref`، `premises`، `pests`، `service`، `notes`، `customer_name`، `contact_phone`، `address`، `in_warranty`، `previous`، و`products` ([{id, name, unit, reentry_hours}]). المحطات أثناء `in_progress`: `pc_arrived` ثم `pc_treated` مع `applications` ([{product_id, qty, location}]، حتى 20)، و`infestation` (none، low، medium، high)، و`received_by`، و`note`. الرفض: `stage_out_of_order`، `infestation_required`، `receiver_required`، `products_required` (إلا للكشف فقط)، `products_invalid`، `unknown_product`. الإنهاء يحتاج `pc_treated` (`proof_required`)، وإنهاء أمر بعقد دوري يُنشئ الأمر التالي بعد `repeat_days`. وقت السماح بالدخول = وقت العلاج + أطول مدة منع بين المبيدات المستخدمة. أسباب التعذّر: customer_absent، no_access، customer_canceled، premises_not_ready، other.

## قطاع تنسيق الحدائق وصيانتها landscape (القطاع 27)

الحديقة (موقع العقد) لعميل: رمز (حتى 12 حرفًا)، والمساحة بالمتر المربع، والخدمات المتعاقد عليها (mowing، pruning، irrigation، fertilizing، planting، weeding، palm_care، pest_spray، cleanup، other)، وأيام الزيارة (1 الاثنين ... 7 الأحد، افتراضيًا الاثنين والخميس [تخمين])، ووقت الزيارة ومدتها (افتراضيًا 120 دقيقة)، ورئيس الطاقم وعدد العمال، ومركبة اختيارية، وهل فيها شبكة ري `irrigation`.

| الطريقة | المسار | الوصف |
|---|---|---|
| GET / POST / PATCH | `/landscape/sites` ، `/landscape/sites/:id` | الحدائق: `legal_entity_id`، `code`، `name`، `customer_id`، `services`، واختياريًا `area`، `address`، `lat`/`lng`، `contact_phone`، `area_m2`، `days`، `visit_time`، `duration_min`، `lead_worker_id`، `crew_size`، `asset_id`، `irrigation`، `instructions`؛ التعديل بـ `version`؛ كل حديقة تعرض `open_faults` |
| POST | `/landscape/visits/generate` | `{date}`: زيارة لكل حديقة فعّالة تُزار ذلك اليوم (`LV-رمز-تاريخ`)، تحجز رئيس الطاقم والمركبة؛ تعيد `created` و`existing` و`skipped` (no_lead، lead_booked، lead_inactive، vehicle_booked، vehicle_out_of_service، past) |
| POST | `/landscape/visits` | زيارة إضافية: `site_id`، `date`، واختياريًا `time`، `services`، `lead_worker_id`، `asset_id`، `note`؛ المرجع `LV-رمز-تاريخ-n` |
| GET | `/landscape/visits?date=` ، `/landscape/visits/:id` | الزيارات مع `state` (assigned، en_route، on_site، done، failed، canceled) والخدمات المخططة والمنفذة وحالة الري والأكياس |
| POST | `/landscape/visits/:id/cancel` | `{reason}` قبل بدء الزيارة |
| POST | `/landscape/visits/:id/close-fault` | `{note}` يغلق عطل الري (leak، broken، dry_area) المسجّل في الزيارة |
| GET | `/landscape/exceptions?date=` | `late_start` (لم تبدأ بعد 30 دقيقة [تخمين])، `no_lead`، `services_undone` (آخر 7 أيام مع `missing`)، `open_faults`، `irrigation_unchecked` (لم تُفحص في آخر 3 زيارات [تخمين]) |
| GET | `/landscape/report?from=&to=` | الزيارات والمنجزة والمتعذرة والإضافية والمتأخرة، والخدمات المخططة والمنفذة ونسبة التنفيذ، وأكياس المخلفات، وأعطال الري؛ إجمالًا وحسب الحديقة، و`services` حسب الخدمة (`key`، `planned`، `done`) |

من التطبيق: مهمة `landscape@1` تحمل `kind: garden_visit` و`site_code`، `site_name`، `customer_name`، `contact_phone`، `services`، `irrigation`، `crew_size`، `area_m2`، `extra`، `instructions`، `address`. المحطات أثناء `in_progress`: `ls_arrived` ثم `ls_done` مع `services` (المنفذة)، و`irrigation` (ok، leak، broken، dry_area، not_checked؛ مطلوبة إن كانت في الحديقة شبكة)، و`waste_bags` (0-500)، و`received_by` اختياريًا، و`note` (مطلوبة إن بقيت خدمة مخططة بلا تنفيذ). الرفض: `stage_out_of_order`، `services_required`، `services_invalid`، `undone_note_required`، `irrigation_required`، `waste_bags_required`. الإنهاء يحتاج `ls_done` (`proof_required`). أسباب التعذّر: no_access، customer_canceled، weather، vehicle_breakdown، other.

## قطاع نقل الأثاث moving (القطاع 5)

طلب النقل (`MV-n`) ينقل بيتًا أو مكتبًا من عنوان إلى عنوان. المراحل: `new` بانتظار المعاينة والسعر ← `quoted` بانتظار رد العميل ← `accepted` بانتظار حجز الطاقم ← `booked` ← `moving` (السائق بدأ) ← `delivered` (فُرّغ) ← `closed`، أو `canceled`. ساعات الحجز وعدد العمال تُقترح من الحجم (غرفة ساعتان وعامل، شقة غرفتين 5 ساعات و3 عمال، فيلا 10 ساعات و6 عمال) [تخمين]. العربون يُسجَّل فقط: المنصة لا تحتفظ بأموال العملاء. يوم النقل: الشاحنة والسائق على المهمة الرئيسية `MV-n-1`، وكل عامل على مهمة طاقم `MV-n-1-H1`… تحجزه حصريًا لنفس النافذة. الأسعار من المكتب.

| المسار | الوصف |
|---|---|
| `GET/POST /v1/moving/jobs` | `{legal_entity_id, customer_id, from_site{area, block?, street?, house?, floor?, apartment?, lift?, phone?}, to_site{...}, home_size: room\|studio\|apt_1..apt_4\|villa\|office, services?[packing, assembly, crating, storage, cleaning], move_at, hours?, crew_size?, notes?, survey_at?}`؛ التصفية `?state=` و`?customer_id=` |
| `GET /v1/moving/jobs/:id` | الطلب مع `items` و`crew` (المهام والأسماء والشاحنة) و`claims` |
| `POST /jobs/:id/survey` | `{volume_m3? (منزلة عشرية واحدة), items?[{room?, name, qty?, fragile?}] (تستبدل القائمة، حتى 300), surveyed_at?}` حتى بدء النقل |
| `POST /jobs/:id/quote` | `{quote_amount, deposit_amount?}`؛ يُستبدل حتى موافقة العميل. العربون لا يتجاوز السعر |
| `POST /jobs/:id/accept` | `{deposit_paid?}`؛ يُستدعى مرة أخرى بـ `deposit_paid: true` عند استلام العربون |
| `POST /jobs/:id/book` | `{driver_worker_id, asset_id, helper_worker_ids?[], starts_at?, hours?}`؛ 409 `vehicle_booked` أو `worker_booked`. بعد تعذّر مهمة السائق يُعاد الحجز ويُحرَّر العمال السابقون |
| `POST /jobs/:id/close` | `{extra_amount?, rating? 1-5, rating_note?}` بعد التفريغ؛ تُنهى مهام الطاقم المفتوحة |
| `POST /jobs/:id/cancel` | `{reason}` قبل بدء النقل |
| `POST /jobs/:id/claims` | `{item, description, claimed_amount?}` خلال 7 أيام من التسليم [تخمين]؛ بعدها 409 `claim_period_over` |
| `POST /claims/:id/decide` | `{status: settled\|rejected, settled_amount (للتسوية), note (مطلوبة للرفض)}` |
| `GET /board?date=` | عمليات اليوم مع الشاحنة والطاقم |
| `GET /exceptions` | `to_quote` (بلا سعر بعد 48 ساعة [تخمين])، `awaiting_answer`، `to_book` (موافق عليها وموعدها خلال يومين بلا طاقم [تخمين])، `deposit_unpaid`، `to_close`، `claims` المفتوحة |
| `GET /report?from&to` | حسب تاريخ النقل: الطلبات والعروض والقبول ونسبته والإيراد (السعر + الإضافي للمغلقة) ومتوسط التقييم والمطالبات والتعويضات، وحسب الحجم |

السائق: تحمل مهمة `moving@1` الرئيسية `kind: move` و`move_ref`، `home_size`، `services`، `volume_m3`، `items_count`، `fragile`، `pickup_address`، `address`، `customer_name`، `contact_phone`، `crew`. في `POST /v1/driver/sync`: محطة `loaded`، ثم `unloaded` مع `received_by` (اسم المستلم) و`note` (ضرر أو نقص). إنهاء المهمة يحتاج `unloaded`. رمز الرفض: `receiver_required`. مهام الطاقم `kind: crew` بالتدفق العادي (قبول، بدء، إنهاء) دون محطات.

## قطاع الحاويات والموانئ containers (القطاع 6)

كل عملية (`CT-n`) تخص حاوية واحدة، ورقمها يُفحص حسب ISO 6346 مع خانة التحقق. ولكل حاوية عملية مفتوحة واحدة فقط في الوقت نفسه.

الرحلات حسب الاتجاه:
- الاستيراد: `port_to_customer` من الميناء إلى العميل، ثم `empty_to_depot` لإرجاع الفارغة إلى الساحة.
- التصدير: `empty_to_customer` فارغة من الساحة إلى العميل، ثم `full_to_port` الممتلئة إلى الميناء.
- النقل الداخلي: `transfer`.

كل رحلة مهمة `containers@1` تحجز الشاحنة والسائق حصريًا، والمدة الافتراضية 180 دقيقة [تخمين]. يمكن حجز الرحلة التالية مسبقًا، لكن السائق لا يسحب الحاوية قبل انتهاء الرحلة السابقة.

الحالات:
- `waiting`: في الميناء أو الساحة.
- `in_transit`: على الطريق.
- `at_customer`: عند العميل.
- `done`: أُرجعت أو أُدخلت الميناء.
- `closed`: مغلقة.
- `canceled`: ملغاة.

المراقبة:
- أيام الأرضيات: من بعد `last_free_day` حتى سحب حاوية الاستيراد من الميناء.
- أيام التأخير: من بعد `return_by` حتى الإرجاع أو الإدخال.
- الحساب بأيام الكويت.

المبالغ يدخلها المكتب عند الإغلاق.

| المسار | الوصف |
|---|---|
| `GET/POST /v1/containers/jobs` | الإنشاء بالحقول: `{legal_entity_id, customer_id, direction: import\|export\|local, container_no, iso_size: 20\|40\|45, ctype?: dry\|high_cube\|reefer\|open_top\|flat_rack\|tank, port: shuwaikh\|shuaiba\|doha\|other, site{name?, area, ...}, line?, doc_no?, seal_no?, weight_kg?, depot?, last_free_day?, return_by?, notes?}`. يرجع 409 `container_open`. البحث بـ `?q=` (رقم الحاوية أو البوليصة) والتصفية بـ `?state=` |
| `GET /jobs/:id` | يرجع العملية مع `legs` و`state` و`next_leg` و`next_booked` و`storage_days` و`detention_days` |
| `POST /jobs/:id/legs` | يحجز الرحلة التالية: `{driver_worker_id, asset_id, starts_at?, duration_min?}`. يرجع 409 `vehicle_booked` أو `driver_booked` أو «all legs are booked» |
| `POST /jobs/:id/ready` | `{at?, seal_no?}`: العميل فرّغ الحاوية أو حمّلها، وهي جاهزة للسحب |
| `POST /jobs/:id/dates` | `{last_free_day?, return_by?}`: تمديد من الخط الملاحي |
| `POST /jobs/:id/close` | `{haulage_amount?, extra_amount?}`، بعد `done` فقط |
| `POST /jobs/:id/cancel` | `{reason}`، قبل سحب الحاوية فقط |
| `GET /board?date=` | رحلات اليوم مرتبة حسب الشاحنة |
| `GET /yard` | قوائم `waiting` و`in_transit` و`at_customer` (مع `days_at_customer`) |
| `GET /exceptions` | `storage_risk`: آخر يوم مجاني اليوم أو غدًا أو فات [تخمين]. `detention_risk`. `ready_to_collect`: جاهزة بلا رحلة. `unbooked`. `to_close` |
| `GET /report?from&to` | الحاويات وTEU والاستيراد والتصدير، والرحلات المنفذة، وأيام الأرضيات والتأخير، والمبالغ، وتفصيل حسب الخط الملاحي |

**تطبيق السائق:** تحمل المهمة في `attributes` الحقول `leg` و`container_no` و`iso_size` و`ctype` و`line` و`doc_no` و`seal_no` و`pickup_address` و`address` و`gate` (هل التسليم عند بوابة). خطوات `POST /v1/driver/sync`:
- محطة `ctr_picked` مع `container_no` (كما قرأه السائق) و`seal_no` اختياري.
- ثم محطة `ctr_dropped` مع `received_by` عند العميل، أو `gate_ref` (رقم إيصال EIR) عند الميناء أو الساحة.
- إنهاء المهمة يحتاج `ctr_dropped`.

رموز الرفض: `container_required`، `container_mismatch`، `previous_leg_open`، `receiver_required`، `gate_ref_required`.

## قطاع صهاريج المياه والديزل والوقود tankers (القطاع 7)

المنتجات: `water_fresh` (ماء عذب)، `water_brackish` (ماء صليبي)، `diesel`، `kerosene`.

**الصهاريج:**
- يُسجَّل كل صهريج بنوعه: `water` للماء أو `fuel` للوقود، وبسعته باللتر.
- لا يُسند طلب وقود لصهريج ماء، ولا العكس، ولا كمية أكبر من سعة الصهريج.
- نوع المركبة `tanker` أُضيف إلى سجل المركبات.

**الطلبات:**
- كل طلب (`TK-n`) مهمة `tankers@1` تحجز الصهريج والسائق حصريًا خلال نافذة التوصيل.
- النافذة ساعتان من وقت البدء إن لم يُحدَّد غير ذلك [تخمين].
- عند تعذّر الرحلة يُعاد إسناد الطلب، وتُحرَّر الحجوزات السابقة.

**الفاقد والأسعار:**
- الفاقد هو المعبأ ناقص المفرّغ. يُنبَّه عليه فوق 0.5% للوقود و3% للماء [تخمين].
- يُنبَّه على أي توصيل يقل عن المطلوب بأكثر من 5% [تخمين].
- السعر لكل 1000 لتر من المكتب، والمبلغ = المفرّغ × السعر.

| المسار | الوصف |
|---|---|
| `GET /v1/tankers/vehicles` | المركبات مع نوع الصهريج وسعته |
| `PUT /vehicles/:assetId` | يسجّل المركبة كصهريج: `{product_class: water\|fuel, capacity_l 500-60000}`. الصلاحية المطلوبة: fleet:write |
| `GET/POST /orders` | الإنشاء: `{legal_entity_id, customer_id, site{name?, area, ...}, product, qty_l 100-60000, from?, to?, unit_price?, notes?}`. التصفية: `?date=` و`?state=` |
| `GET /orders/:id` | يرجع الطلب مع `state` و`loss_l` و`loss_pct` و`loss_flag` و`short` و`amount` |
| `POST /orders/:id/assign` | `{driver_worker_id, asset_id}`. يرجع 400 `not_a_tanker`، أو 409 `wrong_tanker` أو `too_small` أو `vehicle_booked` أو `driver_booked`. يُستخدم أيضًا لإعادة الإسناد بعد التعذّر |
| `POST /orders/:id/record` | تسجيل من الإيصال الورقي: `{loaded_l?, delivered_l, received_by}` |
| `POST /orders/:id/cancel` | `{reason}`، قبل بدء الرحلة فقط |
| `GET/POST /schedules` | الطلبات الثابتة: `{legal_entity_id, customer_id, site, product, qty_l, days[0-6] (0 = الأحد), at_time HH:MM, window_min?, unit_price?}` |
| `POST /schedules/:id/stop` | إيقاف طلب ثابت |
| `POST /schedules/generate` | `{date?}`: ينشئ طلبات ذلك اليوم، مرة واحدة لكل طلب ثابت وتاريخ |
| `GET /board?date=` | طلبات اليوم |
| `GET /exceptions` | `unassigned` (بلا صهريج)، `late` (متأخرة)، `failed` (تعذّرت)، `short` (ناقصة)، `losses` (فاقد)، لآخر 7 أيام وحتى يومين قادمين |
| `GET /report?from&to` | الطلبات واللترات المطلوبة والمفرّغة والفاقد والمبلغ، مع تفصيل حسب المنتج وحسب الصهريج |

**تطبيق السائق:** تحمل المهمة في `attributes` الحقول `product` و`qty_l` و`capacity_l` و`address` و`customer_name` و`contact_phone` و`notes`. في `POST /v1/driver/sync`:
- `tank_filled` مع `litres` و`note` (اسم محطة التعبئة).
- ثم `tank_discharged` مع `litres` و`received_by`.
- لا تنتهي المهمة إلا بعد `tank_discharged`.

رموز الرفض: `litres_required`، `over_capacity`، `more_than_loaded`، `receiver_required`.



## الجلسات والأجهزة (Phase 1)

| الطلب | الوصف |
|---|---|
| `GET /v1/auth/sessions` | أجهزة المستخدم في الشركة الحالية: `id` (عائلة الجلسة)، `started_at`، `last_active_at`، `user_agent`، `ip`، `current` |
| `DELETE /v1/auth/sessions/:id` | إنهاء جهاز من أجهزة المستخدم نفسه (204، أو 404 لغير ذلك). الـ access token لذلك الجهاز يُرفض في طلبه التالي |
| `POST /v1/auth/sessions/end-others` | إنهاء كل الأجهزة الأخرى في الشركة → `{ ended }` |
| `POST /v1/auth/password/change` | يُنهي الأجهزة الأخرى في كل الشركات ويبقي الحالي |
| `POST /v1/auth/password/reset` | يُنهي كل الأجهزة |

الـ access token يحمل `sid` (عائلة الجلسة). التدوير (`/refresh`) يبقي العائلة نفسها.

## حدود الطلبات

مسارات `login`, `register`, `otp/request`, `otp/verify`, `password/forgot`, `password/reset`, `refresh`, `token` محدودة لكل IP ولكل حساب. التجاوز → `429` مع `Retry-After`.
الضبط: `RATE_LIMIT_<RULE>="<count>/<seconds>"` أو `off` (القواعد في `apps/api/src/common/rate-limit.ts`). `RATE_LIMIT_DISABLED=1` لاختبارات المتصفح فقط.

## سجل التدقيق

`GET /v1/audit-log?action=&target_type=&target_id=&actor_id=&from=&to=&limit=&before=` (صلاحية `members:read`).
`action` مطابقة تامة أو بادئة تنتهي بنقطة (`invoice.`). `limit` من 1 إلى 500 (افتراضيًا 200). الرد `{ data, next_cursor }`؛ أرسل `next_cursor` كـ `before` للصفحة التالية.

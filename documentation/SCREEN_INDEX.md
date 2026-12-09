# فهرس الشاشات والميزات · Screen and feature index

> 2026-12-09 · main @ 34388ad. ✅ = صورة حقيقية ملتقطة / real screenshot captured, ⚠️ = غير متحقق بصريًا / not visually verified.

| ID | الشاشة | Screen | Route | Kind | Permission / role | Shot |
|---|---|---|---|---|---|---|
| W-001 | لوحة التوزيع | Dispatch board | `/` | page | tasks:read | ✅ |
| W-002 | المهام | Tasks | `/tasks` | page | tasks:read | ✅ |
| W-002-m1 | المهام › مهمة جديدة | Tasks › New task | `/tasks` | dialog | tasks:read | ✅ |
| W-003 | D-16920-0 | D-16920-0 | `/tasks/40e25ffa-5d25-4e56-aae9-36a9e3273c02` | page | tasks:read | ✅ |
| W-004 | الخريطة الحية | Live map | `/map` | page | fleet:read | ✅ |
| W-005 | المركبات | Vehicles | `/assets` | page | fleet:read | ✅ |
| W-005-m1 | المركبات › إضافة مركبة | Vehicles › Add vehicle | `/assets` | dialog | fleet:read | ✅ |
| W-006 | أجهزة التتبع | Tracking devices | `/devices` | page | fleet:read | ✅ |
| W-006-m1 | أجهزة التتبع › إضافة جهاز تتبع | Tracking devices › Add a tracking device | `/devices` | dialog | fleet:read | ✅ |
| W-007 | تنبيهات المركبات | Vehicle alerts | `/alerts` | page | fleet:read | ✅ |
| W-007-t1 | تنبيهات المركبات › القواعد | Vehicle alerts › Rules | `/alerts` | tab | fleet:read | ✅ |
| W-007-t2 | تنبيهات المركبات › المناطق الجغرافية | Vehicle alerts › Geofences | `/alerts` | tab | fleet:read | ✅ |
| W-008 | السائقون والعاملون | Drivers and workers | `/workers` | page | fleet:read | ✅ |
| W-008-m1 | السائقون والعاملون › إضافة سائق | Drivers and workers › Add a driver | `/workers` | dialog | fleet:read | ✅ |
| W-009 | الوثائق المنتهية والقريبة من الانتهاء | Expired and expiring documents | `/documents` | page | fleet:read | ✅ |
| W-010 | الصيانة | Maintenance | `/maintenance` | page | fleet:read | ✅ |
| W-010-t1 | الصيانة › العيوب والإصلاح | Maintenance › Defects and repairs | `/maintenance` | tab | fleet:read | ✅ |
| W-010-t2 | الصيانة › الفحوصات | Maintenance › Inspections | `/maintenance` | tab | fleet:read | ✅ |
| W-010-t3 | الصيانة › أوامر العمل | Maintenance › Work orders | `/maintenance` | tab | fleet:read | ✅ |
| W-010-t4 | الصيانة › خطط الصيانة الوقائية | Maintenance › Preventive maintenance plans | `/maintenance` | tab | fleet:read | ✅ |
| W-011 | WO-2026-00001 | WO-2026-00001 | `/maintenance/202a3ed6-e078-413b-9442-bb4992ce615b` | page | fleet:read | ✅ |
| W-012 | المصروفات | Expenses | `/expenses` | page | fleet:read | ✅ |
| W-013 | العملاء | Customers | `/customers` | page | customers:read | ✅ |
| W-013-m1 | العملاء › إضافة عميل | Customers › Add a customer | `/customers` | dialog | customers:read | ✅ |
| W-014 | متجر العطور | متجر العطور | `/customers/e88ab965-ab62-4902-9eef-482c5275c44d` | page | customers:read | ✅ |
| W-014-m1 | متجر العطور › إضافة موقع | متجر العطور › Add a site | `/customers/e88ab965-ab62-4902-9eef-482c5275c44d` | dialog | customers:read | ✅ |
| W-015 | العقود | Contracts | `/contracts` | page | customers:read | ✅ |
| W-015-m1 | العقود › عقد جديد | Contracts › New contract | `/contracts` | dialog | customers:read | ✅ |
| W-016 | C-DBB9346C | C-DBB9346C | `/contracts/dbb9346c-ff26-4abc-afbf-b663c62744b0` | page | customers:read | ✅ |
| W-017 | الفواتير | Invoices | `/invoices` | page | billing:read | ✅ |
| W-017-m1 | الفواتير › فاتورة جديدة | Invoices › New invoice | `/invoices` | dialog | billing:read | ✅ |
| W-018 | INV-2026-00001 | INV-2026-00001 | `/invoices/9e97c17a-fbea-4266-8313-fa8f9a2788b6` | page | billing:read | ✅ |
| W-019 | الذمم والتحصيل | Receivables | `/receivables` | page | billing:read | ✅ |
| W-019-t1 | الذمم والتحصيل › الدفعات | Receivables › Batches | `/receivables?tab=payments` | tab | billing:read | ✅ |
| W-019-t2 | الذمم والتحصيل › كشف حساب | Receivables › Statement | `/receivables?tab=statement` | tab | billing:read | ✅ |
| W-019-t3 | الذمم والتحصيل › التحصيل عند الاستلام | Receivables › Cash on delivery | `/receivables?tab=cod` | tab | billing:read | ✅ |
| W-019-t4 | الذمم والتحصيل › كشوف التجّار | Receivables › Merchant statements | `/receivables?tab=settlements` | tab | billing:read | ✅ |
| W-019-t5 | الذمم والتحصيل › ميزان المراجعة | Receivables › Trial balance | `/receivables?tab=trial` | tab | billing:read | ✅ |
| W-020 | التقارير | Reports | `/reports` | page | reports:read | ✅ |
| W-020-t1 | التقارير › أداء السائقين | Reports › Driver performance | `/reports` | tab | reports:read | ✅ |
| W-020-t2 | التقارير › استغلال الأسطول | Reports › Fleet utilisation | `/reports` | tab | reports:read | ✅ |
| W-020-t3 | التقارير › تكاليف التشغيل | Reports › Operating costs | `/reports` | tab | reports:read | ✅ |
| W-021 | الإعدادات | Settings | `/settings` | page | org:read | ✅ |
| W-021-t1 | الإعدادات › الأنشطة | Settings › Activities | `/settings` | tab | org:read | ✅ |
| W-021-t2 | الإعدادات › المستخدمون والصلاحيات | Settings › Users and permissions | `/settings` | tab | org:read | ✅ |
| W-021-t3 | الإعدادات › الفروع | Settings › Branches | `/settings` | tab | org:read | ✅ |
| W-021-t4 | الإعدادات › سجل التدقيق | Settings › Audit log | `/settings` | tab | org:read | ✅ |
| W-021-t5 | الإعدادات › الاشتراك | Settings › Subscription | `/settings` | tab | org:read | ✅ |
| W-021-t6 | الإعدادات › حسابي | Settings › My account | `/settings` | tab | org:read | ✅ |
| W-030 | مركز التوصيل | Delivery hub | `/delivery` | page | tasks:read | ✅ |
| W-030-t1 | مركز التوصيل › استيراد الطلبات | Delivery hub › Import orders | `/delivery` | tab | tasks:read | ✅ |
| W-030-t2 | مركز التوصيل › أرباح السائقين | Delivery hub › Driver earnings | `/delivery` | tab | tasks:read | ✅ |
| W-030-t3 | مركز التوصيل › الإعدادات | Delivery hub › Settings | `/delivery` | tab | tasks:read | ✅ |
| W-031 | الشحن والنقل البري | Road freight | `/freight` | page | tasks:read | ✅ |
| W-031-m1 | الشحن والنقل البري › أمر نقل جديد | Road freight › New transport order | `/freight` | dialog | tasks:read | ✅ |
| W-031-t1 | الشحن والنقل البري › الاستثناءات | Road freight › Exceptions | `/freight` | tab | tasks:read | ✅ |
| W-031-t2 | الشحن والنقل البري › ربح الرحلات | Road freight › Trip profit | `/freight` | tab | tasks:read | ✅ |
| W-031-t3 | الشحن والنقل البري › الناقلون | Road freight › Carriers | `/freight` | tab | tasks:read | ✅ |
| W-031-t4 | الشحن والنقل البري › الإعدادات | Road freight › Settings | `/freight` | tab | tasks:read | ✅ |
| W-032 | جدول الصب | Pour schedule | `/concrete` | page | tasks:read | ✅ |
| W-032-m1 | جدول الصب › طلب صب جديد | Pour schedule › New pour order | `/concrete` | dialog | tasks:read | ✅ |
| W-032-t1 | جدول الصب › الاستثناءات | Pour schedule › Exceptions | `/concrete` | tab | tasks:read | ✅ |
| W-032-t2 | جدول الصب › تقرير الانتظار | Pour schedule › Waiting report | `/concrete` | tab | tasks:read | ✅ |
| W-032-t3 | جدول الصب › الإعدادات | Pour schedule › Settings | `/concrete` | tab | tasks:read | ✅ |
| W-033 | لوحة الإسناد | Staffing board | `/staffing` | page | tasks:read | ✅ |
| W-033-m1 | لوحة الإسناد › طلب توريد جديد | Staffing board › New supply request | `/staffing` | dialog | tasks:read | ✅ |
| W-033-t1 | لوحة الإسناد › كشف الساعات | Staffing board › Timesheet | `/staffing` | tab | tasks:read | ✅ |
| W-033-t2 | لوحة الإسناد › الاستثناءات | Staffing board › Exceptions | `/staffing` | tab | tasks:read | ✅ |
| W-033-t3 | لوحة الإسناد › أفق الورديات | Staffing board › Shift horizon | `/staffing` | tab | tasks:read | ✅ |
| W-033-t4 | لوحة الإسناد › الإعدادات | Staffing board › Settings | `/staffing` | tab | tasks:read | ✅ |
| W-034 | أسطول الشركة | Company fleet | `/internal` | page | tasks:read | ✅ |
| W-034-t1 | أسطول الشركة › الطلبات | Company fleet › Orders | `/internal` | tab | tasks:read | ✅ |
| W-034-t2 | أسطول الشركة › الاستثناءات | Company fleet › Exceptions | `/internal` | tab | tasks:read | ✅ |
| W-034-t3 | أسطول الشركة › من كان يقود؟ | Company fleet › Who was driving? | `/internal` | tab | tasks:read | ✅ |
| W-034-t4 | أسطول الشركة › المفاتيح | Company fleet › Keys | `/internal` | tab | tasks:read | ✅ |
| W-034-t5 | أسطول الشركة › التكلفة على الإدارات | Company fleet › Cost by department | `/internal` | tab | tasks:read | ✅ |
| W-034-t6 | أسطول الشركة › كشف التحميل الشهري | Company fleet › Monthly charge-back | `/internal` | tab | tasks:read | ✅ |
| W-034-t7 | أسطول الشركة › الإدارات | Company fleet › Departments | `/internal` | tab | tasks:read | ✅ |
| W-034-t8 | أسطول الشركة › الإعدادات | Company fleet › Settings | `/internal` | tab | tasks:read | ✅ |
| W-035 | طلبات المركبات | Vehicle requests | `/requests` | page | vehicle_requests:own | ✅ |
| W-036 | التوزيع اليومي | Daily distribution | `/distribution` | page | tasks:read | ✅ |
| W-036-m1 | التوزيع اليومي › مسار توزيع جديد | Daily distribution › New distribution route | `/distribution` | dialog | tasks:read | ✅ |
| W-036-t1 | التوزيع اليومي › الاستثناءات | Daily distribution › Exceptions | `/distribution` | tab | tasks:read | ✅ |
| W-036-t2 | التوزيع اليومي › تقرير التوزيع | Daily distribution › Distribution report | `/distribution` | tab | tasks:read | ✅ |
| W-036-t3 | التوزيع اليومي › الأصناف | Daily distribution › Products | `/distribution` | tab | tasks:read | ✅ |
| W-036-t4 | التوزيع اليومي › الدفعات والصلاحية | Daily distribution › Batches and expiry | `/distribution` | tab | tasks:read | ✅ |
| W-037 | سلسلة التبريد | Cold chain | `/coldchain` | page | tasks:read | ✅ |
| W-037-t1 | سلسلة التبريد › المؤشرات | Cold chain › Indicators | `/coldchain` | tab | tasks:read | ✅ |
| W-038 | البريد والشحن السريع | Courier and express | `/courier` | page | tasks:read | ✅ |
| W-038-t1 | البريد والشحن السريع › المسح في المحطة | Courier and express › Scanning at the station | `/courier` | tab | tasks:read | ✅ |
| W-038-t2 | البريد والشحن السريع › الاستثناءات | Courier and express › Exceptions | `/courier` | tab | tasks:read | ✅ |
| W-038-t3 | البريد والشحن السريع › المؤشرات | Courier and express › Indicators | `/courier` | tab | tasks:read | ✅ |
| W-038-t4 | البريد والشحن السريع › المحطات | Courier and express › Stations | `/courier` | tab | tasks:read | ✅ |
| W-039 | المستودعات | Warehouses | `/warehouse` | page | tasks:read | ✅ |
| W-039-t1 | المستودعات › الاستلام | Warehouses › Pickup | `/warehouse` | tab | tasks:read | ✅ |
| W-039-t2 | المستودعات › أوامر الصرف | Warehouses › Picking orders | `/warehouse` | tab | tasks:read | ✅ |
| W-039-t3 | المستودعات › الاستثناءات | Warehouses › Exceptions | `/warehouse` | tab | tasks:read | ✅ |
| W-039-t4 | المستودعات › التقرير | Warehouses › Report | `/warehouse` | tab | tasks:read | ✅ |
| W-039-t5 | المستودعات › المستودعات والأصناف | Warehouses › Warehouses and products | `/warehouse` | tab | tasks:read | ✅ |
| W-040 | طلبات المتاجر | Store orders | `/ecommerce` | page | tasks:read | ✅ |
| W-040-t1 | طلبات المتاجر › إدخال واستيراد | Store orders › Entry and import | `/ecommerce` | tab | tasks:read | ✅ |
| W-040-t2 | طلبات المتاجر › الاستثناءات | Store orders › Exceptions | `/ecommerce` | tab | tasks:read | ✅ |
| W-040-t3 | طلبات المتاجر › كشف المتجر | Store orders › Store statement | `/ecommerce` | tab | tasks:read | ✅ |
| W-040-t4 | طلبات المتاجر › المتاجر والمفاتيح | Store orders › Stores and keys | `/ecommerce` | tab | tasks:read | ✅ |
| W-041 | النقل المدرسي | School transport | `/school` | page | tasks:read | ✅ |
| W-041-t1 | النقل المدرسي › الخطوط والطلاب | School transport › Lines and students | `/school` | tab | tasks:read | ✅ |
| W-041-t2 | النقل المدرسي › بلاغات الغياب | School transport › Absence notices | `/school` | tab | tasks:read | ✅ |
| W-041-t3 | النقل المدرسي › الاستثناءات | School transport › Exceptions | `/school` | tab | tasks:read | ✅ |
| W-041-t4 | النقل المدرسي › التقرير | School transport › Report | `/school` | tab | tasks:read | ✅ |
| W-042 | التاكسي والليموزين | Taxi and limousine | `/taxi` | page | tasks:read | ✅ |
| W-042-m1 | التاكسي والليموزين › حجز جديد | Taxi and limousine › New booking | `/taxi` | dialog | tasks:read | ✅ |
| W-042-t1 | التاكسي والليموزين › السيارات والتعرفة | Taxi and limousine › Cars and fares | `/taxi` | tab | tasks:read | ✅ |
| W-042-t2 | التاكسي والليموزين › الاستثناءات | Taxi and limousine › Exceptions | `/taxi` | tab | tasks:read | ✅ |
| W-042-t3 | التاكسي والليموزين › التقرير | Taxi and limousine › Report | `/taxi` | tab | tasks:read | ✅ |
| W-043 | الحافلات السياحية | Tour buses | `/tour` | page | tasks:read | ✅ |
| W-043-m1 | الحافلات السياحية › رحلة جديدة | Tour buses › New trip | `/tour` | dialog | tasks:read | ✅ |
| W-043-t1 | الحافلات السياحية › الاستثناءات | Tour buses › Exceptions | `/tour` | tab | tasks:read | ✅ |
| W-043-t2 | الحافلات السياحية › التقرير | Tour buses › Report | `/tour` | tab | tasks:read | ✅ |
| W-044 | خدمات النفط والغاز | Oil and gas services | `/oilgas` | page | tasks:read | ✅ |
| W-044-m1 | خدمات النفط والغاز › خطة رحلة جديدة | Oil and gas services › New journey plan | `/oilgas` | dialog | tasks:read | ✅ |
| W-044-t1 | خدمات النفط والغاز › المواقع | Oil and gas services › Sites | `/oilgas` | tab | tasks:read | ✅ |
| W-044-t2 | خدمات النفط والغاز › إدارة الرحلات | Oil and gas services › Journey management | `/oilgas` | tab | tasks:read | ✅ |
| W-044-t3 | خدمات النفط والغاز › التقرير | Oil and gas services › Report | `/oilgas` | tab | tasks:read | ✅ |
| W-045 | نقل الموظفين | Staff transport | `/shuttle` | page | tasks:read | ✅ |
| W-045-t1 | نقل الموظفين › الخطوط والركاب | Staff transport › Lines and riders | `/shuttle` | tab | tasks:read | ✅ |
| W-045-t2 | نقل الموظفين › الاستثناءات | Staff transport › Exceptions | `/shuttle` | tab | tasks:read | ✅ |
| W-045-t3 | نقل الموظفين › التقرير | Staff transport › Report | `/shuttle` | tab | tasks:read | ✅ |
| W-046 | تأجير المعدات | Equipment rental | `/equipment` | page | tasks:read | ✅ |
| W-046-t1 | تأجير المعدات › عقود التأجير | Equipment rental › Rental contracts | `/equipment` | tab | tasks:read | ✅ |
| W-046-t2 | تأجير المعدات › المعدات | Equipment rental › Equipment | `/equipment` | tab | tasks:read | ✅ |
| W-046-t3 | تأجير المعدات › الاستثناءات | Equipment rental › Exceptions | `/equipment` | tab | tasks:read | ✅ |
| W-046-t4 | تأجير المعدات › التقرير | Equipment rental › Report | `/equipment` | tab | tasks:read | ✅ |
| W-047 | الرافعات وخطط الرفع | Cranes and lift plans | `/cranes` | page | tasks:read | ✅ |
| W-047-m1 | الرافعات وخطط الرفع › خطة رفع جديدة | Cranes and lift plans › New lift plan | `/cranes` | dialog | tasks:read | ✅ |
| W-047-t1 | الرافعات وخطط الرفع › الرافعات وجداول الحمولة | Cranes and lift plans › Cranes and load charts | `/cranes` | tab | tasks:read | ✅ |
| W-047-t2 | الرافعات وخطط الرفع › الاستثناءات | Cranes and lift plans › Exceptions | `/cranes` | tab | tasks:read | ✅ |
| W-047-t3 | الرافعات وخطط الرفع › التقرير | Cranes and lift plans › Report | `/cranes` | tab | tasks:read | ✅ |
| W-048 | جمع النفايات | Waste collection | `/waste` | page | tasks:read | ✅ |
| W-048-t1 | جمع النفايات › الخطوط ونقاط الجمع | Waste collection › Lines and collection points | `/waste` | tab | tasks:read | ✅ |
| W-048-t2 | جمع النفايات › الاستثناءات | Waste collection › Exceptions | `/waste` | tab | tasks:read | ✅ |
| W-048-t3 | جمع النفايات › التقرير | Waste collection › Report | `/waste` | tab | tasks:read | ✅ |
| W-049 | أعمال المرافق | Utility works | `/utilities` | page | tasks:read | ✅ |
| W-049-m1 | أعمال المرافق › أمر عمل جديد | Utility works › New work order | `/utilities` | dialog | tasks:read | ✅ |
| W-049-t1 | أعمال المرافق › الاستثناءات | Utility works › Exceptions | `/utilities` | tab | tasks:read | ✅ |
| W-049-t2 | أعمال المرافق › التقرير | Utility works › Report | `/utilities` | tab | tasks:read | ✅ |
| W-050 | الحراسة والدوريات | Security patrols | `/security` | page | tasks:read | ✅ |
| W-050-t1 | الحراسة والدوريات › المواقع ونقاط التفتيش | Security patrols › Sites and checkpoints | `/security` | tab | tasks:read | ✅ |
| W-050-t2 | الحراسة والدوريات › الحوادث | Security patrols › Incidents | `/security` | tab | tasks:read | ✅ |
| W-050-t3 | الحراسة والدوريات › الاستثناءات | Security patrols › Exceptions | `/security` | tab | tasks:read | ✅ |
| W-050-t4 | الحراسة والدوريات › التقرير | Security patrols › Report | `/security` | tab | tasks:read | ✅ |
| W-051 | مكافحة الحشرات والقوارض | Pest and rodent control | `/pest` | page | tasks:read | ✅ |
| W-051-m1 | مكافحة الحشرات والقوارض › أمر مكافحة جديد | Pest and rodent control › New pest control order | `/pest` | dialog | tasks:read | ✅ |
| W-051-t1 | مكافحة الحشرات والقوارض › سجل المبيدات | Pest and rodent control › Pesticide log | `/pest` | tab | tasks:read | ✅ |
| W-051-t2 | مكافحة الحشرات والقوارض › الاستثناءات | Pest and rodent control › Exceptions | `/pest` | tab | tasks:read | ✅ |
| W-051-t3 | مكافحة الحشرات والقوارض › التقرير | Pest and rodent control › Report | `/pest` | tab | tasks:read | ✅ |
| W-052 | تنسيق الحدائق وصيانتها | Landscaping and maintenance | `/landscape` | page | tasks:read | ✅ |
| W-052-t1 | تنسيق الحدائق وصيانتها › الحدائق والعقود | Landscaping and maintenance › Gardens and contracts | `/landscape` | tab | tasks:read | ✅ |
| W-052-t2 | تنسيق الحدائق وصيانتها › الاستثناءات | Landscaping and maintenance › Exceptions | `/landscape` | tab | tasks:read | ✅ |
| W-052-t3 | تنسيق الحدائق وصيانتها › التقرير | Landscaping and maintenance › Report | `/landscape` | tab | tasks:read | ✅ |
| W-053 | تأجير السيارات | Car rental | `/rental` | page | tasks:read | ✅ |
| W-053-m1 | تأجير السيارات › حجز سيارة | Car rental › Book a car | `/rental` | dialog | tasks:read | ✅ |
| W-053-t1 | تأجير السيارات › السيارات | Car rental › Cars | `/rental` | tab | tasks:read | ✅ |
| W-053-t2 | تأجير السيارات › المخالفات | Car rental › Violations | `/rental` | tab | tasks:read | ✅ |
| W-053-t3 | تأجير السيارات › الاستثناءات | Car rental › Exceptions | `/rental` | tab | tasks:read | ✅ |
| W-053-t4 | تأجير السيارات › التقرير | Car rental › Report | `/rental` | tab | tasks:read | ✅ |
| W-054 | الصيانة الفنية | Technical service | `/service` | page | tasks:read | ✅ |
| W-054-m1 | الصيانة الفنية › بلاغ صيانة جديد | Technical service › New service call | `/service` | dialog | tasks:read | ✅ |
| W-054-t1 | الصيانة الفنية › لوحة اليوم | Technical service › Today's board | `/service` | tab | tasks:read | ✅ |
| W-054-t2 | الصيانة الفنية › الصيانة الدورية | Technical service › Preventive maintenance | `/service` | tab | tasks:read | ✅ |
| W-054-t3 | الصيانة الفنية › الاستثناءات | Technical service › Exceptions | `/service` | tab | tasks:read | ✅ |
| W-054-t4 | الصيانة الفنية › التقرير | Technical service › Report | `/service` | tab | tasks:read | ✅ |
| W-055 | نقل الأثاث | Furniture moving | `/moving` | page | tasks:read | ✅ |
| W-055-m1 | نقل الأثاث › طلب نقل جديد | Furniture moving › New moving order | `/moving` | dialog | tasks:read | ✅ |
| W-055-t1 | نقل الأثاث › لوحة اليوم | Furniture moving › Today's board | `/moving` | tab | tasks:read | ✅ |
| W-055-t2 | نقل الأثاث › الاستثناءات | Furniture moving › Exceptions | `/moving` | tab | tasks:read | ✅ |
| W-055-t3 | نقل الأثاث › التقرير | Furniture moving › Report | `/moving` | tab | tasks:read | ✅ |
| W-056 | الحاويات والموانئ | Containers and ports | `/containers` | page | tasks:read | ✅ |
| W-056-m1 | الحاويات والموانئ › حاوية جديدة | Containers and ports › New container | `/containers` | dialog | tasks:read | ✅ |
| W-056-t1 | الحاويات والموانئ › أين الحاويات | Containers and ports › Where the containers are | `/containers` | tab | tasks:read | ✅ |
| W-056-t2 | الحاويات والموانئ › رحلات اليوم | Containers and ports › Today's trips | `/containers` | tab | tasks:read | ✅ |
| W-056-t3 | الحاويات والموانئ › الاستثناءات | Containers and ports › Exceptions | `/containers` | tab | tasks:read | ✅ |
| W-056-t4 | الحاويات والموانئ › التقرير | Containers and ports › Report | `/containers` | tab | tasks:read | ✅ |
| W-057 | صهاريج المياه والديزل والوقود | Water, diesel and fuel tankers | `/tankers` | page | tasks:read | ✅ |
| W-057-m1 | صهاريج المياه والديزل والوقود › طلب توصيل جديد | Water, diesel and fuel tankers › New delivery order | `/tankers` | dialog | tasks:read | ✅ |
| W-057-t1 | صهاريج المياه والديزل والوقود › لوحة اليوم | Water, diesel and fuel tankers › Today's board | `/tankers` | tab | tasks:read | ✅ |
| W-057-t2 | صهاريج المياه والديزل والوقود › الطلبات الثابتة | Water, diesel and fuel tankers › Standing orders | `/tankers` | tab | tasks:read | ✅ |
| W-057-t3 | صهاريج المياه والديزل والوقود › الصهاريج | Water, diesel and fuel tankers › Tankers | `/tankers` | tab | tasks:read | ✅ |
| W-057-t4 | صهاريج المياه والديزل والوقود › الاستثناءات | Water, diesel and fuel tankers › Exceptions | `/tankers` | tab | tasks:read | ✅ |
| W-057-t5 | صهاريج المياه والديزل والوقود › التقرير | Water, diesel and fuel tankers › Report | `/tankers` | tab | tasks:read | ✅ |
| S-001 | login | login | `/login` | special | — | ✅ |
| S-002 | login-error | login-error | `/login` | special | — | ✅ |
| S-003 | register | register | `/login` | special | — | ✅ |
| S-004 | forgot | forgot | `/login` | special | — | ✅ |
| S-005 | reset | reset | `/login/reset?token=invalid-demo-token` | special | — | ✅ |
| S-006 | redirect-to-login | redirect-to-login | `/login?next=%2Ftasks` | special | — | ✅ |
| S-007 | login-phone (LOGIN_PHONE=1 only) | login-phone (LOGIN_PHONE=1 only) | `/login` | special | — | ✅ |
| S-008 | pick-company | pick-company | `/login` | special | — | ✅ |
| S-009 | onboard-company | onboard-company | `/login` | special | — | ✅ |
| S-009-e1 | onboard-no-pack-error | onboard-no-pack-error | `/login` | special | — | ✅ |
| S-010 | platform-admin | platform-admin | `/platform` | special | platform_admin | ✅ |
| S-010-t1 | platform-admin tab | platform-admin tab | `/platform` | special | platform_admin | ✅ |
| S-010-t2 | platform-admin tab | platform-admin tab | `/platform` | special | platform_admin | ✅ |
| S-010-t3 | platform-admin tab | platform-admin tab | `/platform` | special | platform_admin | ✅ |
| S-011 | landing-dispatcher | landing-dispatcher | `/` | special | dispatcher | ✅ |
| S-012 | landing-accountant | landing-accountant | `/` | special | accountant | ✅ |
| S-013 | landing-branch_supervisor | landing-branch_supervisor | `/` | special | branch_supervisor | ✅ |
| S-014 | landing-expert | landing-expert | `/` | special | expert | ✅ |
| S-015 | landing-customer | landing-customer | `/portal` | special | customer | ✅ |
| S-015-m1 | portal-new-request | portal-new-request | `/portal` | special | customer | ✅ |
| S-016 | landing-employee | landing-employee | `/requests` | special | employee | ✅ |
| S-016-m1 | employee-new-request | employee-new-request | `/requests` | special | employee | ✅ |
| S-017 | landing-admin | landing-admin | `/settings?tab=account` | special | admin | ✅ |
| S-018 | driver-on-web | driver-on-web | `/` | special | driver | ✅ |
| S-019 | invite-accept | invite-accept | `/invite?token=1be0d67c-89b3-4b1c-9157-312a23aa0a6c.cOcMxmtNtK3mwwfMqtpKg2H5Y486MRADlAaD5aYlqnk` | special | — | ✅ |
| S-021 | public-tracking-invalid | public-tracking-invalid | `/track/invalid-token` | special | — | ✅ |
| S-022 | 404 | 404 | `/no-such-page` | special | — | ✅ |
| S-020 | public-tracking | public-tracking | `/track/1ePnutMF3Z9p-l9CBaPk5HurjWOAqJyy` | special | — | ✅ |

شاشات تطبيق السائق: انظر الفصل 5 · Driver app screens: see chapter 5 ([ar](ar/05-driver-app.md), [en](en/05-driver-app.md)).

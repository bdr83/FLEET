# 4. Activity (sector) screens

An activity screen appears in the sidebar under "Operations" only when the activity is enabled for the company (Settings › Activities) and allowed by its plan. Each activity was captured inside its own demo company. Readiness is as the platform itself shows it: "Ready" (verified end to end), "Pilot" (works and tested, not yet run with a real customer), "Needs approval" (child safety, fuel, oil fields or lifting).

| Ref | Activity | Sector | Readiness |
|---|---|---|---|
| [W-030](#w-030) | Delivery hub | 1 | Ready for operation |
| [W-031](#w-031) | Road freight | 2 | Pilot |
| [W-032](#w-032) | Pour schedule | 20 | Ready for operation |
| [W-033](#w-033) | Staffing board | 14 | Ready for operation |
| [W-034](#w-034) | Company fleet | 21 | Ready for operation |
| [W-035](#w-035) | Vehicle requests | 21 | Ready for operation |
| [W-036](#w-036) | Daily distribution | 29 | Ready for operation |
| [W-037](#w-037) | Cold chain | 3 | Pilot |
| [W-038](#w-038) | Courier and express | 4 | Pilot |
| [W-039](#w-039) | Warehouses | 8 | Pilot |
| [W-040](#w-040) | Store orders | 9 | Pilot |
| [W-041](#w-041) | School transport | 10 | Needs approval before operation |
| [W-042](#w-042) | Taxi and limousine | 12 | Pilot |
| [W-043](#w-043) | Tour buses | 13 | Pilot |
| [W-044](#w-044) | Oil and gas services | 18 | Needs approval before operation |
| [W-045](#w-045) | Staff transport | 11 | Pilot |
| [W-046](#w-046) | Equipment rental | 16 | Pilot |
| [W-047](#w-047) | Cranes and lift plans | 19 | Needs approval before operation |
| [W-048](#w-048) | Waste collection | 23 | Pilot |
| [W-049](#w-049) | Utility works | 24 | Pilot |
| [W-050](#w-050) | Security patrols | 25 | Pilot |
| [W-051](#w-051) | Pest and rodent control | 26 | Pilot |
| [W-052](#w-052) | Landscaping and maintenance | 27 | Pilot |
| [W-053](#w-053) | Car rental | 17 | Pilot |
| [W-054](#w-054) | Technical service | 22 | Pilot |
| [W-055](#w-055) | Furniture moving | 5 | Pilot |
| [W-056](#w-056) | Containers and ports | 6 | Pilot |
| [W-057](#w-057) | Water, diesel and fuel tankers | 7 | Needs approval before operation |

### W-030 · Delivery hub (مركز التوصيل)

![W-030 Delivery hub](../screenshots/annotated/web-en/W-030.png)

| | |
|---|---|
| Reference | W-030 |
| Purpose | Order delivery and couriers: Delivery orders, recipient tracking, COD, commissions. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `delivery` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Delivery hub — `/delivery` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Delivery hub»
2. **Button**: «Auto-assign»
3. **Tabs**: «Exceptions | Import orders | Driver earnings | Settings»
4. **Number cards**: «Late 0 | Proofs waiting for approval 0 | Failed, not returned 0 | High cash on hand 0»

**Buttons and actions**

- «Auto-assign»

**Number cards**: Late 0 · Proofs waiting for approval 0 · Failed, not returned 0 · High cash on hand 0

**Empty state as shown**: «None»

**Tabs**: «Exceptions» (default) · [«Import orders»](#w-030-t1) · [«Driver earnings»](#w-030-t2) · [«Settings»](#w-030-t3)

**Notes and restrictions**: Readiness: Ready for operation. Each order gets a 4-digit delivery PIN and a public tracking link for the recipient. Auto-assignment picks the nearest courier on shift. Import accepts a file and never duplicates the same order.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-030 dark mode](../screenshots/web-dark/W-030.png)

</details>

#### W-030-t1 · Tab "Import orders"

![W-030-t1 Tab "Import orders"](../screenshots/annotated/web-ar/W-030-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Import orders" tab on screen [W-030](#w-030).

**Numbered elements**

1. **Screen title**: «Delivery hub»
2. **Button**: «Auto-assign»
3. **Tabs**: «Exceptions | Import orders | Driver earnings | Settings»
4. **Button**: «استيراد 0 طلب»

**Buttons and actions**

- «Auto-assign»
- «استيراد 0 طلب»

#### W-030-t2 · Tab "Driver earnings"

![W-030-t2 Tab "Driver earnings"](../screenshots/annotated/web-ar/W-030-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Driver earnings" tab on screen [W-030](#w-030).

**Numbered elements**

1. **Screen title**: «Delivery hub»
2. **Button**: «Auto-assign»
3. **Tabs**: «Exceptions | Import orders | Driver earnings | Settings»
4. **Field or filter**: «From»
5. **Field or filter**: «To»

**Buttons and actions**

- «Auto-assign»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Empty state as shown**: «لا توجد تسليمات في الفترة»

#### W-030-t3 · Tab "Settings"

![W-030-t3 Tab "Settings"](../screenshots/annotated/web-ar/W-030-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Settings" tab on screen [W-030](#w-030).

**Purpose**: The activity's default values (charges, limits, durations) for this company.

**Numbered elements**

1. **Screen title**: «Delivery hub»
2. **Button**: «Auto-assign»
3. **Tabs**: «Exceptions | Import orders | Driver earnings | Settings»
4. **Field or filter**: «Maximum open orders per driver»
5. **Field or filter**: «Auto-assign range (km)»
6. **Field or filter**: «Last valid location within (minutes)»
7. **Button**: «Save» — Saves the changes.

**Buttons and actions**

- «Auto-assign»
- «Save» — Saves the changes.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| التسليم يحتاج رمز المستلم (أو صورة/توقيع يوافق عليه المكتب) عندما يكون للطلب رقم | check box |  |
| Maximum open orders per driver | number (required) |  |
| Auto-assign range (km) | number (required) |  |
| Last valid location within (minutes) | number (required) |  |
| Delivery time for an order with no due time (minutes) | number (required) |  |
| Driver commission per delivery | text (required) |  |
| Commission per failed attempt | text (required) |  |
| Cash on hand alert at | text (required) |  |

### W-031 · Road freight (الشحن والنقل البري)

![W-031 Road freight](../screenshots/annotated/web-en/W-031.png)

| | |
|---|---|
| Reference | W-031 |
| Purpose | Road freight: Transport orders, trucks and trailers, subcontracted carriers, trip profit. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `freight` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Road freight — `/freight` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Road freight»
2. **Tabs**: «Shipments | Exceptions | Trip profit | Carriers | Settings»
3. **Number cards**: «Open 1 | No truck or carrier 0 | On the road 0 | With carriers 0»
4. **Field or filter**: «Status Open Delivered Problems All»
5. **Field or filter**: «From»
6. **Button**: «New transport order»
7. **Field or filter**: «Open Delivered Problems All»
8. **Table**: columns: Waybill | Customer | From → To | Loading | Deliver by | Load | Truck / carrier | Stage | Status
9. **Button**: «WB-16920»

**Buttons and actions**

- «New transport order»
- «WB-16920»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| Status | drop-down | Open / Delivered / Problems / All |

**Table** (columns): Waybill · Customer · From → To · Loading · Deliver by · Load · Truck / carrier · Stage · Status — 1 rows in the demo data

**Number cards**: Open 1 · No truck or carrier 0 · On the road 0 · With carriers 0

**Tabs**: «Shipments» (default) · [«Exceptions»](#w-031-t1) · [«Trip profit»](#w-031-t2) · [«Carriers»](#w-031-t3) · [«Settings»](#w-031-t4)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-031-m1 · Dialog "New transport order"

![W-031-m1 Dialog "New transport order"](../screenshots/annotated/web-ar/W-031-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New transport order" on screen [W-031](#w-031). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New transport order»
2. **Button**: «✕»
3. **Field or filter**: «Waybill number»
4. **Field or filter**: «العميل بدون عميل»
5. **Field or filter**: «No customer»
6. **Button**: «Create» — Creates the record with the entered data.

**Buttons and actions**

- «✕»
- «Create» — Creates the record with the entered data.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Waybill number | text (required) |  |
| Customer | drop-down | No customer |
| Load type | drop-down | Full truck / Part load |
| Billing | drop-down | Per trip / Per kilometre / Per tonne |
| Load description | text (required) |  |
| Number of packages | number |  |
| Weight (kg) | number |  |
| Planned distance (km) | number |  |
| Loading at | text (required) |  |
| Loading area | text |  |
| Loading phone | text |  |
| Loading time | date and time (required) |  |
| Unloading at | text (required) |  |
| Unloading area | text |  |
| Recipient phone | text |  |
| Deliver by | date and time (required) |  |
| Notes | text |  |

#### W-031-t1 · Tab "Exceptions"

![W-031-t1 Tab "Exceptions"](../screenshots/annotated/web-ar/W-031-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-031](#w-031).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Road freight»
2. **Tabs**: «Shipments | Exceptions | Trip profit | Carriers | Settings»
3. **Number cards**: «تحميلها خلال 24 ساعة بلا تخطيط 0 | متأخرة عن موعد التسليم 0 | شاحنات تنتظر بعد الوقت المجاني 0 | اختلاف وزن 0»

**Number cards**: تحميلها خلال 24 ساعة بلا تخطيط 0 · متأخرة عن موعد التسليم 0 · شاحنات تنتظر بعد الوقت المجاني 0 · اختلاف وزن 0

**Empty state as shown**: «لا يوجد»

#### W-031-t2 · Tab "Trip profit"

![W-031-t2 Tab "Trip profit"](../screenshots/annotated/web-ar/W-031-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Trip profit" tab on screen [W-031](#w-031).

**Numbered elements**

1. **Screen title**: «Road freight»
2. **Tabs**: «Shipments | Exceptions | Trip profit | Carriers | Settings»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «رحلات مسلّمة 0 من 1 | الربح 0.000 KWD | ربح الرحلة — | في الموعد — | الإيراد 0.000 KWD | كلفة الكيلومتر — | استغلال الحمولة — | ساعات انتظار»
6. **Table**: columns: Waybill | Customer | Loading | Execution | Status | Revenue | Carrier | Expenses | Profit
7. **Button**: «WB-16920»

**Buttons and actions**

- «WB-16920»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Waybill · Customer · Loading · Execution · Status · Revenue · Carrier · Expenses · Profit — 1 rows in the demo data

**Number cards**: رحلات مسلّمة 0 من 1 · الربح 0.000 KWD · ربح الرحلة — · في الموعد — · الإيراد 0.000 KWD · كلفة الكيلومتر — · استغلال الحمولة — · ساعات انتظار محتسبة 0

#### W-031-t3 · Tab "Carriers"

![W-031-t3 Tab "Carriers"](../screenshots/annotated/web-ar/W-031-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Carriers" tab on screen [W-031](#w-031).

**Numbered elements**

1. **Screen title**: «Road freight»
2. **Tabs**: «Shipments | Exceptions | Trip profit | Carriers | Settings»
3. **Field or filter**: «Carrier name»
4. **Field or filter**: «Phone»
5. **Field or filter**: «Commercial registration»
6. **Button**: «Add a carrier»

**Buttons and actions**

- «Add a carrier»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Carrier name | text (required) |  |
| Phone | text |  |
| Commercial registration | text |  |

**Empty state as shown**: «لا يوجد ناقلون بعد»

#### W-031-t4 · Tab "Settings"

![W-031-t4 Tab "Settings"](../screenshots/annotated/web-ar/W-031-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Settings" tab on screen [W-031](#w-031).

**Purpose**: The activity's default values (charges, limits, durations) for this company.

**Numbered elements**

1. **Screen title**: «Road freight»
2. **Tabs**: «Shipments | Exceptions | Trip profit | Carriers | Settings»
3. **Field or filter**: «Free waiting at each end (minutes)»
4. **Field or filter**: «Allowed weight difference (%)»
5. **Button**: «Save» — Saves the changes.

**Buttons and actions**

- «Save» — Saves the changes.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Free waiting at each end (minutes) | number (required) |  |
| Allowed weight difference (%) | number (required) |  |

### W-032 · Pour schedule (جدول الصب)

![W-032 Pour schedule](../screenshots/annotated/web-en/W-032.png)

| | |
|---|---|
| Reference | W-032 |
| Purpose | Ready-mix concrete: Pour orders, mixers, tickets, waiting. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `concrete` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Pour schedule — `/concrete` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Pour schedule»
2. **Button**: «New pour order»
3. **Tabs**: «Schedule | Exceptions | Waiting report | Settings»
4. **Number cards**: «Scheduled today 12 m³ | Poured today 0 m³ | Mixers working / available 0 / 0 | Average waiting on site —»
5. **Button**: «1 MX-169200»
6. **Button**: «2»

**Buttons and actions**

- «New pour order»
- «RM-16920 Scheduled برج الريم، الشرق · C35 · 12 m³»
- «1 MX-169200»
- «2»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Number cards**: Scheduled today 12 m³ · Poured today 0 m³ · Mixers working / available 0 / 0 · Average waiting on site —

**Tabs**: «Schedule» (default) · [«Exceptions»](#w-032-t1) · [«Waiting report»](#w-032-t2) · [«Settings»](#w-032-t3)

**Notes and restrictions**: Readiness: Ready for operation. A pour order is split into loads by mixer capacity and pour rate. Default values (mixer capacity, waiting charges) await a concrete expert's approval.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-032 dark mode](../screenshots/web-dark/W-032.png)

</details>

#### W-032-m1 · Dialog "New pour order"

![W-032-m1 Dialog "New pour order"](../screenshots/annotated/web-ar/W-032-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New pour order" on screen [W-032](#w-032). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New pour order»
2. **Button**: «✕»
3. **Field or filter**: «Order number»
4. **Field or filter**: «العميل بدون عميل مسجّل»
5. **Field or filter**: «No registered customer»

**Buttons and actions**

- «✕»
- «Create and schedule the loads»
- «Back»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Order number | text (required) |  |
| Customer | drop-down | No registered customer |
| Mix | text (required) |  |
| Quantity (m³) | text (required) |  |
| Pour rate (m³/hour) | text (required) |  |
| Day | date (required) |  |
| Pour start | time (required) |  |
| Needs a pump | check box |  |
| Project name | text |  |
| Zone | text |  |
| Block | text |  |
| Street | text |  |
| Plot | text |  |
| Site engineer | text |  |
| Engineer's mobile | text |  |
| Latitude | text |  |
| Longitude | text |  |
| Notes | text |  |

#### W-032-t1 · Tab "Exceptions"

![W-032-t1 Tab "Exceptions"](../screenshots/annotated/web-ar/W-032-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-032](#w-032).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Pour schedule»
2. **Button**: «New pour order»
3. **Tabs**: «Schedule | Exceptions | Waiting report | Settings»
4. **Number cards**: «عمر الخرسانة يقترب من الحد 0 | انتظار فوق المجاني 0 | حمولات قريبة بلا خلاطة 1 | مواقع متوقفة أو بلا دبوس 0»
5. **Table**: columns: Order | Ticket | Quantity | Planned arrival
6. **Button**: «RM-16920»

**Buttons and actions**

- «New pour order»
- «RM-16920»

**Table** (columns): Order · Ticket · Quantity · Planned arrival — 1 rows in the demo data

**Number cards**: عمر الخرسانة يقترب من الحد 0 · انتظار فوق المجاني 0 · حمولات قريبة بلا خلاطة 1 · مواقع متوقفة أو بلا دبوس 0

**Empty state as shown**: «لا يوجد»

#### W-032-t2 · Tab "Waiting report"

![W-032-t2 Tab "Waiting report"](../screenshots/annotated/web-ar/W-032-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Waiting report" tab on screen [W-032](#w-032).

**Numbered elements**

1. **Screen title**: «Pour schedule»
2. **Button**: «New pour order»
3. **Tabs**: «Schedule | Exceptions | Waiting report | Settings»
4. **Field or filter**: «From»
5. **Field or filter**: «To»

**Buttons and actions**

- «New pour order»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Empty state as shown**: «لا توجد تذاكر موقّعة في الفترة»

#### W-032-t3 · Tab "Settings"

![W-032-t3 Tab "Settings"](../screenshots/annotated/web-ar/W-032-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Settings" tab on screen [W-032](#w-032).

**Purpose**: The activity's default values (charges, limits, durations) for this company.

**Numbered elements**

1. **Screen title**: «Pour schedule»
2. **Button**: «New pour order»
3. **Tabs**: «Schedule | Exceptions | Waiting report | Settings»
4. **Field or filter**: «Mixer capacity (m³)»
5. **Field or filter**: «Maximum concrete age (minutes)»
6. **Field or filter**: «Age warning at (minutes)»
7. **Button**: «Save directly (unapproved)»
8. **Button**: «Send the values above to the expert for approval»

**Buttons and actions**

- «New pour order»
- «Save directly (unapproved)»
- «Send the values above to the expert for approval»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Mixer capacity (m³) | number (required) |  |
| Maximum concrete age (minutes) | number (required) |  |
| Age warning at (minutes) | number (required) |  |
| Free waiting on site (minutes) | number (required) |  |
| Loading to arrival (minutes) | number (required) |  |
| Full cycle time (minutes) | number (required) |  |
| Reason for the proposal | text |  |

**Empty state as shown**: «لا توجد مقترحات»

### W-033 · Staffing board (لوحة الإسناد)

![W-033 Staffing board](../screenshots/annotated/web-en/W-033.png)

| | |
|---|---|
| Reference | W-033 |
| Purpose | Driver and courier supply: Assigning drivers to customers, attendance, timesheets. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `staffing` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Staffing board — `/staffing` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Staffing board»
2. **Button**: «‹»
3. **Button**: «›»
4. **Button**: «New supply request»
5. **Tabs**: «Coverage | Timesheet | Exceptions | Shift horizon | Settings»
6. **Number cards**: «Active requests 1 | Covered in Wednesday 09/12 1 / 2 | Checked in 0 / 1 | Days waiting for customer approval 0»
7. **Table**: columns: Order | Wednesday 09/12 | Thursday 10/12 | Friday 11/12 | Saturday 12/12 | Sunday 13/12 | Monday 14/12 | Tuesday 15/12
8. **Button**: «SR-16920»

**Buttons and actions**

- «›»
- «‹»
- «New supply request»
- «SR-16920»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From day | date |  |

**Table** (columns): Order · Wednesday 09/12 · Thursday 10/12 · Friday 11/12 · Saturday 12/12 · Sunday 13/12 · Monday 14/12 · Tuesday 15/12 — 1 rows in the demo data

**Number cards**: Active requests 1 · Covered in Wednesday 09/12 1 / 2 · Checked in 0 / 1 · Days waiting for customer approval 0

**Tabs**: «Coverage» (default) · [«Timesheet»](#w-033-t1) · [«Exceptions»](#w-033-t2) · [«Shift horizon»](#w-033-t3) · [«Settings»](#w-033-t4)

**Notes and restrictions**: Readiness: Ready for operation. Assigning for a period creates a daily assigned shift per work day, and a driver cannot be assigned to two overlapping orders. The customer approves or disputes hours from the portal.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-033 dark mode](../screenshots/web-dark/W-033.png)

</details>

#### W-033-m1 · Dialog "New supply request"

![W-033-m1 Dialog "New supply request"](../screenshots/annotated/web-ar/W-033-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New supply request" on screen [W-033](#w-033). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New supply request»
2. **Button**: «✕»
3. **Field or filter**: «Order number»
4. **Field or filter**: «العميل اختر شركة التموين»
5. **Field or filter**: «اختر شركة التموين»

**Buttons and actions**

- «✕»
- «Create the request»
- «Back»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Order number | text (required) |  |
| Customer | drop-down (required) | Choose / شركة التموين |
| Type | drop-down | driver / Delivery courier |
| Number | number (required) |  |
| From | date (required) |  |
| To | date (required) |  |
| Shift start | time (required) |  |
| Shift end | time (required) |  |
| Billing | drop-down | Hourly / Daily |
| With a vehicle from our fleet | check box |  |
| Sunday | check box |  |
| Monday | check box |  |
| Tuesday | check box |  |
| Wednesday | check box |  |
| Thursday | check box |  |
| Friday | check box |  |
| Saturday | check box |  |
| Site name | text |  |
| Zone | text |  |
| Block | text |  |
| Street | text |  |
| Contact at the customer | text |  |
| Their mobile | text |  |
| Latitude | text |  |
| Longitude | text |  |
| Notes | text |  |

#### W-033-t1 · Tab "Timesheet"

![W-033-t1 Tab "Timesheet"](../screenshots/annotated/web-ar/W-033-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Timesheet" tab on screen [W-033](#w-033).

**Numbered elements**

1. **Screen title**: «Staffing board»
2. **Button**: «New supply request»
3. **Tabs**: «Coverage | Timesheet | Exceptions | Shift horizon | Settings»
4. **Number cards**: «ساعات منجزة 0 س»
5. **Field or filter**: «From»
6. **Field or filter**: «To»

**Buttons and actions**

- «New supply request»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Number cards**: ساعات منجزة 0 س

**Empty state as shown**: «لا توجد أيام عمل في الفترة»

#### W-033-t2 · Tab "Exceptions"

![W-033-t2 Tab "Exceptions"](../screenshots/annotated/web-ar/W-033-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-033](#w-033).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Staffing board»
2. **Button**: «New supply request»
3. **Tabs**: «Coverage | Timesheet | Exceptions | Shift horizon | Settings»
4. **Number cards**: «لم يحضر بعد موعده 1 | مناوبات قريبة بلا سائق 0 | اعتراضات مفتوحة 0 | مستندات تنتهي 0»
5. **Table**: columns: Order | Driver | Time
6. **Button**: «SR-16920»

**Buttons and actions**

- «New supply request»
- «SR-16920»

**Table** (columns): Order · Driver · Time — 1 rows in the demo data

**Table** (columns): Order · Customer · Ends · Assigned — 1 rows in the demo data

**Number cards**: لم يحضر بعد موعده 1 · مناوبات قريبة بلا سائق 0 · اعتراضات مفتوحة 0 · مستندات تنتهي 0

**Empty state as shown**: «لا يوجد»

#### W-033-t3 · Tab "Shift horizon"

![W-033-t3 Tab "Shift horizon"](../screenshots/annotated/web-ar/W-033-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Shift horizon" tab on screen [W-033](#w-033).

**Numbered elements**

1. **Screen title**: «Staffing board»
2. **Button**: «New supply request»
3. **Tabs**: «Coverage | Timesheet | Exceptions | Shift horizon | Settings»
4. **Number cards**: «تعيينات جارية 1 | متأخرة عن الأفق 0 | الأفق 93 يومًا»
5. **Table**: columns: Order | Driver | From | To | Shifts until | المستهدف |

**Buttons and actions**

- «New supply request»

**Table** (columns): Order · Driver · From · To · Shifts until · Target ·  — 1 rows in the demo data

**Number cards**: تعيينات جارية 1 · متأخرة عن الأفق 0 · الأفق 93 يومًا

#### W-033-t4 · Tab "Settings"

![W-033-t4 Tab "Settings"](../screenshots/annotated/web-ar/W-033-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Settings" tab on screen [W-033](#w-033).

**Purpose**: The activity's default values (charges, limits, durations) for this company.

**Numbered elements**

1. **Screen title**: «Staffing board»
2. **Button**: «New supply request»
3. **Tabs**: «Coverage | Timesheet | Exceptions | Shift horizon | Settings»
4. **Field or filter**: «Customer site radius for check-in (m)»
5. **Field or filter**: «Lateness grace before an alert (minutes)»
6. **Field or filter**: «تقريب الساعات بالدقيقة كل 5 دقيقة كل 10 دقيقة كل 1»
7. **Button**: «Save» — Saves the changes.

**Buttons and actions**

- «New supply request»
- «Save» — Saves the changes.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer site radius for check-in (m) | number (required) |  |
| Lateness grace before an alert (minutes) | number (required) |  |
| Hours rounding | drop-down | By the minute / كل 5 دقيقة / كل 10 دقيقة / كل 15 دقيقة / كل 30 دقيقة / Hourly |
| Driving licence | check box |  |
| Residency | check box |  |
| Civil ID card | check box |  |
| Work permit | check box |  |

### W-034 · Company fleet (أسطول الشركة)

![W-034 Company fleet](../screenshots/annotated/web-en/W-034.png)

| | |
|---|---|
| Reference | W-034 |
| Purpose | In-house company fleet: Employee vehicle requests, approval, cost per kilometre. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `internal` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Company fleet — `/internal` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Company fleet»
2. **Button**: «›»
3. **Button**: «‹»
4. **Tabs**: «Vehicles today | Orders | Exceptions | Who was driving? | Keys | Cost by department | Monthly charge-back | Departments | Settings»
5. **Number cards**: «Available now 1 | On a trip 0 | Requests waiting for approval 0 | Approved, no vehicle 0»
6. **Table**: columns: Vehicle | Now | Meter | Today's bookings
7. **Button**: «VR-1»

**Buttons and actions**

- «›»
- «‹»
- «VR-1»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Vehicle · Now · Meter · Today's bookings — 1 rows in the demo data

**Number cards**: Available now 1 · On a trip 0 · Requests waiting for approval 0 · Approved, no vehicle 0

**Tabs**: «Vehicles today» (default) · [«Orders»](#w-034-t1) · [«Exceptions»](#w-034-t2) · [«Who was driving?»](#w-034-t3) · [«Keys»](#w-034-t4) · [«Cost by department»](#w-034-t5) · [«Monthly charge-back»](#w-034-t6) · [«Departments»](#w-034-t7) · [«Settings»](#w-034-t8)

**Notes and restrictions**: Readiness: Ready for operation. An employee requests a vehicle from "Vehicle requests", the manager or office approves, then allocation, hand-over and return with odometer and fuel, and the cost is charged to the department.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-034 dark mode](../screenshots/web-dark/W-034.png)

</details>

#### W-034-t1 · Tab "Orders"

![W-034-t1 Tab "Orders"](../screenshots/annotated/web-ar/W-034-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Orders" tab on screen [W-034](#w-034).

**Numbered elements**

1. **Screen title**: «Company fleet»
2. **Tabs**: «Vehicles today | Orders | Exceptions | Who was driving? | Keys | Cost by department | Monthly charge-back | Departments | Settings»
3. **Field or filter**: «الحالة المفتوحة الكل بانتظار الموافقة موافق عليه م»
4. **Field or filter**: «المفتوحة الكل بانتظار الموافقة موافق عليه مرفوض خُ»
5. **Table**: columns: Order | Department | Requester | Period | Requested | Vehicle | Status
6. **Button**: «VR-1»

**Buttons and actions**

- «VR-1»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | Open / All / Waiting for approval / Approved / Rejected / Vehicle allocated / Vehicle with the employee / Returned … |

**Table** (columns): Order · Department · Requester · Period · Requested · Vehicle · Status — 1 rows in the demo data

#### W-034-t2 · Tab "Exceptions"

![W-034-t2 Tab "Exceptions"](../screenshots/annotated/web-ar/W-034-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-034](#w-034).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Company fleet»
2. **Tabs**: «Vehicles today | Orders | Exceptions | Who was driving? | Keys | Cost by department | Monthly charge-back | Departments | Settings»
3. **Number cards**: «تأخر إرجاعها 0 | تبدأ قريبًا بلا مركبة 0 | لم تُستلم في موعدها 0 | تنتظر قرار المدير 0»

**Number cards**: تأخر إرجاعها 0 · تبدأ قريبًا بلا مركبة 0 · لم تُستلم في موعدها 0 · تنتظر قرار المدير 0

**Empty state as shown**: «لا يوجد»

#### W-034-t3 · Tab "Who was driving?"

![W-034-t3 Tab "Who was driving?"](../screenshots/annotated/web-ar/W-034-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Who was driving?" tab on screen [W-034](#w-034).

**Numbered elements**

1. **Screen title**: «Company fleet»
2. **Tabs**: «Vehicles today | Orders | Exceptions | Who was driving? | Keys | Cost by department | Monthly charge-back | Departments | Settings»
3. **Field or filter**: «المركبة اختر IN-169200»
4. **Field or filter**: «Time of the violation»
5. **Field or filter**: «اختر IN-169200»
6. **Button**: «Search»

**Buttons and actions**

- «Search»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Vehicle | drop-down (required) | Choose / IN-169200 |
| Time of the violation | date and time (required) |  |

#### W-034-t4 · Tab "Keys"

![W-034-t4 Tab "Keys"](../screenshots/annotated/web-ar/W-034-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Keys" tab on screen [W-034](#w-034).

**Numbered elements**

1. **Screen title**: «Company fleet»
2. **Tabs**: «Vehicles today | Orders | Exceptions | Who was driving? | Keys | Cost by department | Monthly charge-back | Departments | Settings»
3. **Number cards**: «في الخزانة 0 | مع أشخاص 0 | متأخرة عن موعد الإرجاع 0 | مفقودة 0»
4. **Button**: «Register a key»
5. **Field or filter**: «كل المفاتيح في الخزانة مع شخص مفقود خارج الخدمة»

**Buttons and actions**

- «Register a key»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All keys / In the cabinet / With a person / Lost / Out of service |

**Number cards**: في الخزانة 0 · مع أشخاص 0 · متأخرة عن موعد الإرجاع 0 · مفقودة 0

**Empty state as shown**: «لا توجد مفاتيح مسجّلة. سجّل مفتاحًا أساسيًا واحتياطيًا لكل مركبة.»

#### W-034-t5 · Tab "Cost by department"

![W-034-t5 Tab "Cost by department"](../screenshots/annotated/web-ar/W-034-t5.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Cost by department" tab on screen [W-034](#w-034).

**Numbered elements**

1. **Screen title**: «Company fleet»
2. **Tabs**: «Vehicles today | Orders | Exceptions | Who was driving? | Keys | Cost by department | Monthly charge-back | Departments | Settings»
3. **Field or filter**: «From»
4. **Field or filter**: «To»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Empty state as shown**: «لا توجد مشاوير مُرجعة في الفترة»

#### W-034-t6 · Tab "Monthly charge-back"

![W-034-t6 Tab "Monthly charge-back"](../screenshots/annotated/web-ar/W-034-t6.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Monthly charge-back" tab on screen [W-034](#w-034).

**Numbered elements**

1. **Screen title**: «Company fleet»
2. **Tabs**: «Vehicles today | Orders | Exceptions | Who was driving? | Keys | Cost by department | Monthly charge-back | Departments | Settings»
3. **Field or filter**: «Month»
4. **Button**: «Calculate the month»

**Buttons and actions**

- «Calculate the month»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Month | text |  |

**Empty state as shown**: «لم يُحسب هذا الشهر بعد»

#### W-034-t7 · Tab "Departments"

![W-034-t7 Tab "Departments"](../screenshots/annotated/web-ar/W-034-t7.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Departments" tab on screen [W-034](#w-034).

**Numbered elements**

1. **Screen title**: «Company fleet»
2. **Tabs**: «Vehicles today | Orders | Exceptions | Who was driving? | Keys | Cost by department | Monthly charge-back | Departments | Settings»
3. **Table**: columns: Department | Cost centre | Monthly budget | Manager (approves requests) | Employees
4. **Field or filter**: «بلا مدير (يقرر المكتب) حساب العرض سعد سائق الشركة»
5. **Field or filter**: «Department name»
6. **Field or filter**: «Cost centre»
7. **Button**: «Add a department»

**Buttons and actions**

- «Add a department»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Department name | text (required) |  |
| Cost centre | text |  |
| Monthly budget (KWD) | text |  |
| Manager | drop-down | — / حساب العرض / سعد سائق الشركة / موظفة العرض |
| — | text |  |
| مدير العلاقات العامة | drop-down | No manager (the office decides) / حساب العرض / سعد سائق الشركة / موظفة العرض |
| إدارة حساب العرض | drop-down | — / العلاقات العامة |
| إدارة سعد سائق الشركة | drop-down | — / العلاقات العامة |
| إدارة موظفة العرض | drop-down | — / العلاقات العامة |

**Table** (columns): Department · Cost centre · Monthly budget · Manager (approves requests) · Employees — 1 rows in the demo data

**Table** (columns): User · Role · Department — 3 rows in the demo data

#### W-034-t8 · Tab "Settings"

![W-034-t8 Tab "Settings"](../screenshots/annotated/web-ar/W-034-t8.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Settings" tab on screen [W-034](#w-034).

**Purpose**: The activity's default values (charges, limits, durations) for this company.

**Numbered elements**

1. **Screen title**: «Company fleet»
2. **Tabs**: «Vehicles today | Orders | Exceptions | Who was driving? | Keys | Cost by department | Monthly charge-back | Departments | Settings»
3. **Field or filter**: «Auto-approve trips up to (hours)»
4. **Field or filter**: «Price per kilometre (KWD)»
5. **Field or filter**: «Driver hourly rate (KWD)»
6. **Button**: «Save» — Saves the changes.

**Buttons and actions**

- «Save» — Saves the changes.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| A request needs the department manager's approval | check box |  |
| Auto-approve trips up to (hours) | number |  |
| Price per kilometre (KWD) | text (required) |  |
| Driver hourly rate (KWD) | text (required) |  |
| Return grace before an alert (minutes) | number (required) |  |
| Work starts | time (required) |  |
| Work ends | time (required) |  |

### W-035 · Vehicle requests (طلبات المركبات)

![W-035 Vehicle requests](../screenshots/annotated/web-en/W-035.png)

| | |
|---|---|
| Reference | W-035 |
| Purpose | The employee's page to request a company vehicle and follow their requests. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Employee (vehicle requests) (permission `vehicle_requests:own`), and activity `internal` must be enabled |
| How to open | Sidebar › Operations › Vehicle requests — `/requests` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Vehicle requests»
2. **Button**: «Request a vehicle»
3. **Table**: columns: Order | Purpose | Period | Requested | Vehicle | Status
4. **Button**: «VR-1»

**Buttons and actions**

- «Request a vehicle»
- «VR-1»

**Table** (columns): Order · Purpose · Period · Requested · Vehicle · Status — 1 rows in the demo data

**Notes and restrictions**: Readiness: Ready for operation. This screen is all an "employee" account sees. The request goes through the department manager or the office according to company policy.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

### W-036 · Daily distribution (التوزيع اليومي)

![W-036 Daily distribution](../screenshots/annotated/web-en/W-036.png)

| | |
|---|---|
| Reference | W-036 |
| Purpose | Daily distribution (factories, restaurants, retail): Distribution routes, returns, cash settlement. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `distribution` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Daily distribution — `/distribution` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Daily distribution»
2. **Button**: «‹»
3. **Button**: «›»
4. **Button**: «New route»
5. **Tabs**: «Today's routes | Exceptions | Distribution report | Products | Batches and expiry»
6. **Number cards**: «Routes 1 | Stops done 0 / 2 | Cash collected / due 0.000 KWD / 0.000 | Waiting for cash settlement 0»
7. **Table**: columns: Route | Vehicle | Driver | Window | Stops | Cash | Status
8. **Button**: «DR-1»

**Buttons and actions**

- «›»
- «‹»
- «New route»
- «DR-1»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Route · Vehicle · Driver · Window · Stops · Cash · Status — 1 rows in the demo data

**Number cards**: Routes 1 · Stops done 0 / 2 · Cash collected / due 0.000 KWD / 0.000 · Waiting for cash settlement 0

**Tabs**: «Today's routes» (default) · [«Exceptions»](#w-036-t1) · [«Distribution report»](#w-036-t2) · [«Products»](#w-036-t3) · [«Batches and expiry»](#w-036-t4)

**Notes and restrictions**: Readiness: Ready for operation.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-036 dark mode](../screenshots/web-dark/W-036.png)

</details>

#### W-036-m1 · Dialog "New distribution route"

![W-036-m1 Dialog "New distribution route"](../screenshots/annotated/web-ar/W-036-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New route" on screen [W-036](#w-036). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New distribution route»
2. **Button**: «✕»
3. **Field or filter**: «Day»
4. **Field or filter**: «المركبة اختر DS-169200»
5. **Field or filter**: «اختر DS-169200»
6. **Button**: «+ صنف»
7. **Button**: «+ توقف»

**Buttons and actions**

- «✕»
- «+ صنف»
- «+ توقف»
- «Save the route»
- «Back»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date (required) |  |
| Vehicle | drop-down (required) | Choose / DS-169200 |
| Driver | drop-down (required) | Choose / مبارك |
| From | time (required) |  |
| To | time (required) |  |
| Branch or customer | text (required) |  |
| Address | text |  |
| Payment | drop-down | On account / Cash on delivery |
| Notes | text |  |
| صنف 1 للتوقف 1 | drop-down | Item / لبن (كرتون) / حليب (كرتون) |
| Quantity | text |  |

#### W-036-t1 · Tab "Exceptions"

![W-036-t1 Tab "Exceptions"](../screenshots/annotated/web-ar/W-036-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-036](#w-036).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Daily distribution»
2. **Button**: «New route»
3. **Tabs**: «Today's routes | Exceptions | Distribution report | Products | Batches and expiry»
4. **Number cards**: «نقص نقد عند التسليم 0 | عهدة لم تُسوَّ 0 | توقفات تعذّرت 0 | مرتجعات 0»
5. **Table**: columns: Route | Day | Driver | Stops | Cash
6. **Button**: «DR-1»

**Buttons and actions**

- «New route»
- «DR-1»

**Table** (columns): Route · Day · Driver · Stops · Cash — 1 rows in the demo data

**Number cards**: نقص نقد عند التسليم 0 · عهدة لم تُسوَّ 0 · توقفات تعذّرت 0 · مرتجعات 0

**Empty state as shown**: «لا يوجد»

#### W-036-t2 · Tab "Distribution report"

![W-036-t2 Tab "Distribution report"](../screenshots/annotated/web-ar/W-036-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Distribution report" tab on screen [W-036](#w-036).

**Numbered elements**

1. **Screen title**: «Daily distribution»
2. **Button**: «New route»
3. **Tabs**: «Today's routes | Exceptions | Distribution report | Products | Batches and expiry»
4. **Field or filter**: «From»
5. **Field or filter**: «To»
6. **Table**: columns: Day | Route | Driver | Stops | Distance | Planned | Delivered | Returned | Collected | Handed to the office | Difference

**Buttons and actions**

- «New route»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Day · Route · Driver · Stops · Distance · Planned · Delivered · Returned · Collected · Handed to the office · Difference — 1 rows in the demo data

#### W-036-t3 · Tab "Products"

![W-036-t3 Tab "Products"](../screenshots/annotated/web-ar/W-036-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Products" tab on screen [W-036](#w-036).

**Numbered elements**

1. **Screen title**: «Daily distribution»
2. **Button**: «New route»
3. **Tabs**: «Today's routes | Exceptions | Distribution report | Products | Batches and expiry»
4. **Table**: columns: Code | Item | Unit | Price | Batches | أقل صلاحية عند التحميل |
5. **Button**: «Deactivate»
6. **Field or filter**: «Code»
7. **Field or filter**: «Name»
8. **Field or filter**: «الوحدة حبة كرتون صندوق كغ لتر كيس»
9. **Button**: «Add a product»

**Buttons and actions**

- «New route»
- «Deactivate»
- «Add a product»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| — | check box |  |
| Code | text (required) |  |
| Name | text (required) |  |
| Unit | drop-down | Piece / Carton / Box / kg / L / Bag |
| Price (KWD) | text |  |
| Batch tracking | drop-down | No / Yes: not loaded without a batch number |
| Minimum shelf life at loading (days) | text |  |

**Table** (columns): Code · Item · Unit · Price · Batches · Minimum shelf life at loading ·  — 2 rows in the demo data

#### W-036-t4 · Tab "Batches and expiry"

![W-036-t4 Tab "Batches and expiry"](../screenshots/annotated/web-ar/W-036-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Batches and expiry" tab on screen [W-036](#w-036).

**Numbered elements**

1. **Screen title**: «Daily distribution»
2. **Button**: «New route»
3. **Tabs**: «Today's routes | Exceptions | Distribution report | Products | Batches and expiry»
4. **Number cards**: «دفعات معروضة 0 | تنتهي خلال 7 أيام 0»
5. **Field or filter**: «الحالة سارية مسحوبة الكل»
6. **Field or filter**: «تنتهي خلال أي وقت اليوم أو منتهية 7 أيام 30 يومًا»
7. **Button**: «+ دفعة»
8. **Field or filter**: «سارية مسحوبة الكل»

**Buttons and actions**

- «New route»
- «+ دفعة»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | Active / Recalled / All |
| Expiring within | drop-down | Any time / Today or expired / 7 أيام / 30 يومًا |

**Number cards**: دفعات معروضة 0 · تنتهي خلال 7 أيام 0

**Empty state as shown**: «لا توجد دفعات»

### W-037 · Cold chain (سلسلة التبريد)

![W-037 Cold chain](../screenshots/annotated/web-en/W-037.png)

| | |
|---|---|
| Reference | W-037 |
| Purpose | Food distribution and cold chain: Chilled and frozen routes, delivery windows, temperature readings, damage and expiry. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `coldchain` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Cold chain — `/coldchain` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Cold chain»
2. **Tabs**: «Exceptions | Indicators»
3. **Number cards**: «Readings out of range (7 days) 0 | Refrigerated routes without a recent reading 0 | Deliveries late for the window 0 | Items expiring 0»

**Number cards**: Readings out of range (7 days) 0 · Refrigerated routes without a recent reading 0 · Deliveries late for the window 0 · Items expiring 0

**Empty state as shown**: «None»

**Tabs**: «Exceptions» (default) · [«Indicators»](#w-037-t1)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-037-t1 · Tab "Indicators"

![W-037-t1 Tab "Indicators"](../screenshots/annotated/web-ar/W-037-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Indicators" tab on screen [W-037](#w-037).

**Purpose**: Performance indicators for the period.

**Numbered elements**

1. **Screen title**: «Cold chain»
2. **Tabs**: «Exceptions | Indicators»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «الالتزام بمواعيد التسليم — | خسائر التلف 0.000 KWD | نسبة التلف — | نسبة المرتجعات — | توقفات في الساعة — | قراءات ضمن النطاق — | التسليمات »
6. **Table**: columns: Route | Day | Class | Driver | Delivered | On time | Delivered | Damaged | Returned | Stops/hour | Readings

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Route · Day · Class · Driver · Delivered · On time · Delivered · Damaged · Returned · Stops/hour · Readings — 1 rows in the demo data

**Number cards**: الالتزام بمواعيد التسليم — · خسائر التلف 0.000 KWD · نسبة التلف — · نسبة المرتجعات — · توقفات في الساعة — · قراءات ضمن النطاق — · التسليمات 0 من 2 · رفض الاستلام 0

### W-038 · Courier and express (البريد والشحن السريع)

![W-038 Courier and express](../screenshots/annotated/web-en/W-038.png)

| | |
|---|---|
| Reference | W-038 |
| Purpose | Courier and express: Waybills and stations, barcode scanning, delivery attempts, return to sender. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `courier` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Courier and express — `/courier` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Courier and express»
2. **Tabs**: «Shipments | Scanning at the station | Exceptions | Indicators | Stations»
3. **Number cards**: «At stations 3 | Between stations 0 | With couriers 0 | Waiting to return to sender 0»
4. **Button**: «New shipment»
5. **Button**: «Search»
6. **Table**: columns: Waybill | Sender | Recipient | Service | Pieces | Location | Attempts | Time | Status
7. **Button**: «AWB-169202»
8. **Button**: «AWB-169201»

**Buttons and actions**

- «Search»
- «New shipment»
- «AWB-169202»
- «AWB-169201»
- «AWB-169200»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Waybill or recipient's or sender's mobile | text |  |

**Table** (columns): Waybill · Sender · Recipient · Service · Pieces · Location · Attempts · Time · Status — 3 rows in the demo data

**Number cards**: At stations 3 · Between stations 0 · With couriers 0 · Waiting to return to sender 0

**Tabs**: «Shipments» (default) · [«Scanning at the station»](#w-038-t1) · [«Exceptions»](#w-038-t2) · [«Indicators»](#w-038-t3) · [«Stations»](#w-038-t4)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-038-t1 · Tab "Scanning at the station"

![W-038-t1 Tab "Scanning at the station"](../screenshots/annotated/web-ar/W-038-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Scanning at the station" tab on screen [W-038](#w-038).

**Numbered elements**

1. **Screen title**: «Courier and express»
2. **Tabs**: «Shipments | Scanning at the station | Exceptions | Indicators | Stations»
3. **Field or filter**: «المحطة اختر AHM · محطة الأحمدي»
4. **Field or filter**: «العملية استلام في المحطة فرز إرسال من المحطة وصول»
5. **Field or filter**: «اختر AHM · محطة الأحمدي»
6. **Button**: «تسجيل المسح (0)»

**Buttons and actions**

- «تسجيل المسح (0)»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Station | drop-down (required) | Choose / AHM · محطة الأحمدي |
| Operation | drop-down | Received at the station / Sorting / Dispatched from the station / Arrived at the station / Back after an attempt / Handed to sender (return) |
| Waybills | long text (required) |  |

#### W-038-t2 · Tab "Exceptions"

![W-038-t2 Tab "Exceptions"](../screenshots/annotated/web-ar/W-038-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-038](#w-038).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Courier and express»
2. **Tabs**: «Shipments | Scanning at the station | Exceptions | Indicators | Stations»
3. **Number cards**: «تجاوزت موعدها 0 | راكدة في محطة 0 | فشلت ولم تعد للمحطة 0 | تنتظر الإرجاع للمرسل 0»

**Number cards**: تجاوزت موعدها 0 · راكدة في محطة 0 · فشلت ولم تعد للمحطة 0 · تنتظر الإرجاع للمرسل 0

**Empty state as shown**: «لا توجد شحنات»

#### W-038-t3 · Tab "Indicators"

![W-038-t3 Tab "Indicators"](../screenshots/annotated/web-ar/W-038-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Indicators" tab on screen [W-038](#w-038).

**Purpose**: Performance indicators for the period.

**Numbered elements**

1. **Screen title**: «Courier and express»
2. **Tabs**: «Shipments | Scanning at the station | Exceptions | Indicators | Stations»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «نسبة التسليم 0% | من أول محاولة — | في الموعد — | نسبة الإرجاع للمرسل 0%»
6. **Table**: columns: Service | Shipments | Delivery | First attempt | On time | Return | COD المحصّل

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Service · Shipments · Delivery · First attempt · On time · Return · COD المحصّل — 2 rows in the demo data

**Table** (columns): Sender · Shipments · Delivery · First attempt · On time · Return · COD المحصّل — 1 rows in the demo data

**Number cards**: نسبة التسليم 0% · من أول محاولة — · في الموعد — · نسبة الإرجاع للمرسل 0%

#### W-038-t4 · Tab "Stations"

![W-038-t4 Tab "Stations"](../screenshots/annotated/web-ar/W-038-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Stations" tab on screen [W-038](#w-038).

**Numbered elements**

1. **Screen title**: «Courier and express»
2. **Tabs**: «Shipments | Scanning at the station | Exceptions | Indicators | Stations»
3. **Button**: «Add a station»
4. **Table**: columns: Code | Name | Zone | شحنات فيها |

**Buttons and actions**

- «Add a station»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Code (KWI) | text |  |
| Station name | text |  |
| Zone | text |  |

**Table** (columns): Code · Name · Zone · Shipments in it ·  — 1 rows in the demo data

### W-039 · Warehouses (المستودعات)

![W-039 Warehouses](../screenshots/annotated/web-en/W-039.png)

| | |
|---|---|
| Reference | W-039 |
| Purpose | Warehousing and storage: Storage locations, receiving and issuing, first expiry first out, stock counts, storage for customers. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `warehouse` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Warehouses — `/warehouse` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Warehouses»
2. **Tabs**: «Stock | Pickup | Picking orders | Exceptions | Report | Warehouses and products»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Product, location or customer | text |  |

**Empty state as shown**: «No stock»

**Tabs**: «Stock» (default) · [«Pickup»](#w-039-t1) · [«Picking orders»](#w-039-t2) · [«Exceptions»](#w-039-t3) · [«Report»](#w-039-t4) · [«Warehouses and products»](#w-039-t5)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-039-t1 · Tab "Pickup"

![W-039-t1 Tab "Pickup"](../screenshots/annotated/web-ar/W-039-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Pickup" tab on screen [W-039](#w-039).

**Numbered elements**

1. **Screen title**: «Warehouses»
2. **Tabs**: «Stock | Pickup | Picking orders | Exceptions | Report | Warehouses and products»
3. **Field or filter**: «المستودع اختر»
4. **Field or filter**: «المالك بضاعة الشركة»
5. **Field or filter**: «Choose»
6. **Button**: «+ سطر»
7. **Button**: «Record the receipt»

**Buttons and actions**

- «+ سطر»
- «Record the receipt»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Warehouse | drop-down (required) | Choose |
| Owner | drop-down | Company goods |
| Receipt number | text (required) |  |
| صنف السطر 1 | drop-down | Item |
| Quantity | number |  |
| موقع السطر 1 | drop-down | Site |
| Batch | text |  |
| صلاحية السطر 1 | date |  |

**Empty state as shown**: «لا توجد استلامات»

#### W-039-t2 · Tab "Picking orders"

![W-039-t2 Tab "Picking orders"](../screenshots/annotated/web-ar/W-039-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Picking orders" tab on screen [W-039](#w-039).

**Numbered elements**

1. **Screen title**: «Warehouses»
2. **Tabs**: «Stock | Pickup | Picking orders | Exceptions | Report | Warehouses and products»
3. **Field or filter**: «المفتوحة والمجموعة المشحونة الملغاة»
4. **Button**: «New picking order»

**Buttons and actions**

- «New picking order»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | Open and picked / Shipped / Cancelled |

**Empty state as shown**: «لا توجد أوامر»

#### W-039-t3 · Tab "Exceptions"

![W-039-t3 Tab "Exceptions"](../screenshots/annotated/web-ar/W-039-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-039](#w-039).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Warehouses»
2. **Tabs**: «Stock | Pickup | Picking orders | Exceptions | Report | Warehouses and products»
3. **Number cards**: «أصناف تحت حد الطلب 0 | صلاحية خلال 30 يومًا 0 | أوامر متأخرة 0 | استلامات بفروق 0»

**Number cards**: أصناف تحت حد الطلب 0 · صلاحية خلال 30 يومًا 0 · أوامر متأخرة 0 · استلامات بفروق 0

**Empty state as shown**: «لا يوجد»

#### W-039-t4 · Tab "Report"

![W-039-t4 Tab "Report"](../screenshots/annotated/web-ar/W-039-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-039](#w-039).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Warehouses»
2. **Tabs**: «Stock | Pickup | Picking orders | Exceptions | Report | Warehouses and products»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «وحدات مستلمة 0 | وحدات مصروفة 0 | أوامر مشحونة 0 | مواقع مشغولة الآن 0»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Number cards**: وحدات مستلمة 0 · وحدات مصروفة 0 · أوامر مشحونة 0 · مواقع مشغولة الآن 0

**Empty state as shown**: «لا توجد حركة»

#### W-039-t5 · Tab "Warehouses and products"

![W-039-t5 Tab "Warehouses and products"](../screenshots/annotated/web-ar/W-039-t5.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Warehouses and products" tab on screen [W-039](#w-039).

**Numbered elements**

1. **Screen title**: «Warehouses»
2. **Tabs**: «Stock | Pickup | Picking orders | Exceptions | Report | Warehouses and products»
3. **Button**: «Add a warehouse»
4. **Field or filter**: «Warehouse»
5. **Field or filter**: «تخزين التقاط رصيف حجر»
6. **Button**: «Add locations»
7. **Field or filter**: «Company goods»
8. **Button**: «Add a product»

**Buttons and actions**

- «Add a warehouse»
- «Add locations»
- «Add a product»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Has expiry | check box |  |
| Code | text |  |
| Warehouse name | text |  |
| Zone | text |  |
| Locations warehouse | drop-down | Warehouse |
| Location codes: A-01 A-02 … | text |  |
| Location type | drop-down | Storage / Pick / Dock / Quarantine |
| Product owner | drop-down | Company goods |
| SKU | text |  |
| Product name | text |  |
| Unit | drop-down | piece / Carton / Pallet / kg / L / Bag |
| Reorder point | number |  |

**Empty state as shown**: «لا توجد مستودعات بعد»، «لا توجد أصناف بعد»

### W-040 · Store orders (طلبات المتاجر)

![W-040 Store orders](../screenshots/annotated/web-en/W-040.png)

| | |
|---|---|
| Reference | W-040 |
| Purpose | E-commerce shipping: Stores send their orders with an API key or a file, tracking for the store, returns, COD statement. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `ecommerce` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Store orders — `/ecommerce` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Store orders»
2. **Tabs**: «Orders | Entry and import | Exceptions | Store statement | Stores and keys»
3. **Field or filter**: «All statuses Received Being prepared Ready to ship»
4. **Field or filter**: «All stores»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Store | drop-down | All stores |
| Status | drop-down | All statuses / Received / Being prepared / Ready to ship / Waiting for the driver / Out for delivery / Handed over / Delivery failed … |
| Order number, waybill or phone | text |  |

**Empty state as shown**: «No orders»

**Tabs**: «Orders» (default) · [«Entry and import»](#w-040-t1) · [«Exceptions»](#w-040-t2) · [«Store statement»](#w-040-t3) · [«Stores and keys»](#w-040-t4)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-040-t1 · Tab "Entry and import"

![W-040-t1 Tab "Entry and import"](../screenshots/annotated/web-ar/W-040-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Entry and import" tab on screen [W-040](#w-040).

**Numbered elements**

1. **Screen title**: «Store orders»
2. **Tabs**: «Orders | Entry and import | Exceptions | Store statement | Stores and keys»
3. **Field or filter**: «المتجر اختر»
4. **Field or filter**: «Choose»
5. **Field or filter**: «Orders»
6. **Button**: «إنشاء طلب»

**Buttons and actions**

- «إنشاء طلب»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Store | drop-down (required) | Choose |
| Orders | long text (required) |  |

#### W-040-t2 · Tab "Exceptions"

![W-040-t2 Tab "Exceptions"](../screenshots/annotated/web-ar/W-040-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-040](#w-040).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Store orders»
2. **Tabs**: «Orders | Entry and import | Exceptions | Store statement | Stores and keys»
3. **Number cards**: «لم تُشحن بعد 24 ساعة 0 | تعذر تسليمها 0 | مرتجعات مفتوحة 0 | متاجر لها COD عندنا 0»

**Number cards**: لم تُشحن بعد 24 ساعة 0 · تعذر تسليمها 0 · مرتجعات مفتوحة 0 · متاجر لها COD عندنا 0

**Empty state as shown**: «لا توجد طلبات»، «لا يوجد»

#### W-040-t3 · Tab "Store statement"

![W-040-t3 Tab "Store statement"](../screenshots/annotated/web-ar/W-040-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Store statement" tab on screen [W-040](#w-040).

**Numbered elements**

1. **Screen title**: «Store orders»
2. **Tabs**: «Orders | Entry and import | Exceptions | Store statement | Stores and keys»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Field or filter**: «Choose the store»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |
| Statement store | drop-down | Choose the store |

#### W-040-t4 · Tab "Stores and keys"

![W-040-t4 Tab "Stores and keys"](../screenshots/annotated/web-ar/W-040-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Stores and keys" tab on screen [W-040](#w-040).

**Numbered elements**

1. **Screen title**: «Store orders»
2. **Tabs**: «Orders | Entry and import | Exceptions | Store statement | Stores and keys»
3. **Button**: «Add a store»

**Buttons and actions**

- «Add a store»

**Empty state as shown**: «لا توجد متاجر بعد. المتجر عميل من قائمة العملاء.»

### W-041 · School transport (النقل المدرسي)

![W-041 School transport](../screenshots/annotated/web-en/W-041.png)

| | |
|---|---|
| Reference | W-041 |
| Purpose | School transport: Morning and afternoon lines, students and guardians, an attendant, boarding, drop-off and child handover, absence notices, alert for a student left on the bus. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `school` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › School transport — `/school` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «School transport»
2. **Tabs**: «Today's trips | Lines and students | Absence notices | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Button**: «Generate today's trips»
5. **Table**: columns: Departure | Line | School | Bus, driver and attendant | Status | Students | 
6. **Button**: «Students»

**Buttons and actions**

- «Generate today's trips»
- «Students»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Departure · Line · School · Bus, driver and attendant · Status · Students ·  — 1 rows in the demo data

**Tabs**: «Today's trips» (default) · [«Lines and students»](#w-041-t1) · [«Absence notices»](#w-041-t2) · [«Exceptions»](#w-041-t3) · [«Report»](#w-041-t4)

**Notes and restrictions**: Readiness: Needs approval before operation. This activity is marked "needs approval" because it concerns child safety: procedures and a guardian portal must be approved before running it with customers.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-041-t1 · Tab "Lines and students"

![W-041-t1 Tab "Lines and students"](../screenshots/annotated/web-ar/W-041-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Lines and students" tab on screen [W-041](#w-041).

**Numbered elements**

1. **Screen title**: «School transport»
2. **Tabs**: «Today's trips | Lines and students | Absence notices | Exceptions | Report»
3. **Button**: «Add a line»
4. **Table**: columns: Line | School | Departure | Days | Stations | Bus, driver and attendant | الطلاب |
5. **Button**: «Edit»
6. **Button**: «Students»

**Buttons and actions**

- «Add a line»
- «Edit»
- «Students»

**Table** (columns): Line · School · Departure · Days · Stations · Bus, driver and attendant · Students ·  — 1 rows in the demo data

#### W-041-t2 · Tab "Absence notices"

![W-041-t2 Tab "Absence notices"](../screenshots/annotated/web-ar/W-041-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Absence notices" tab on screen [W-041](#w-041).

**Numbered elements**

1. **Screen title**: «School transport»
2. **Tabs**: «Today's trips | Lines and students | Absence notices | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Field or filter**: «الخط — N7 · النور ← الجابرية»
5. **Button**: «Record the absence»
6. **Field or filter**: «— N7 · النور ← الجابرية»

**Buttons and actions**

- «Record the absence»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |
| Line | drop-down | — / N7 · النور ← الجابرية |
| Requester | drop-down (required) | — |
| Trip | drop-down | Both ways / Outbound only / Return only |
| Reported by | drop-down | Guardian / School / Office |
| Note | text |  |

**Empty state as shown**: «لا بلاغات غياب لهذا اليوم»

#### W-041-t3 · Tab "Exceptions"

![W-041-t3 Tab "Exceptions"](../screenshots/annotated/web-ar/W-041-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-041](#w-041).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «School transport»
2. **Tabs**: «Today's trips | Lines and students | Absence notices | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Number cards**: «طلاب باقون في حافلة 0 | رحلات متأخرة عن الانطلاق 0 | رحلات بلا مشرفة 0 | خطوط بلا رحلة 0»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Number cards**: طلاب باقون في حافلة 0 · رحلات متأخرة عن الانطلاق 0 · رحلات بلا مشرفة 0 · خطوط بلا رحلة 0

**Empty state as shown**: «لا يوجد»

#### W-041-t4 · Tab "Report"

![W-041-t4 Tab "Report"](../screenshots/annotated/web-ar/W-041-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-041](#w-041).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «School transport»
2. **Tabs**: «Today's trips | Lines and students | Absence notices | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «رحلات منفذة 0 / 1 | الانطلاق في الموعد — | طلاب منقولون 0 | غياب (منه ببلاغ) 0 (0)»
6. **Table**: columns: School | Customer | Lines | Trips | Done | Cancelled | Failed | On time | Carried | Absence | Check-ins

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): School · Customer · Lines · Trips · Done · Cancelled · Failed · On time · Carried · Absence · Check-ins — 1 rows in the demo data

**Number cards**: رحلات منفذة 0 / 1 · الانطلاق في الموعد — · طلاب منقولون 0 · غياب (منه ببلاغ) 0 (0)

### W-042 · Taxi and limousine (التاكسي والليموزين)

![W-042 Taxi and limousine](../screenshots/annotated/web-en/W-042.png)

| | |
|---|---|
| Reference | W-042 |
| Purpose | Taxi and limousine: Immediate and advance bookings and airport trips, car classes and fares, arrival, pickup and drop-off with kilometres, company accounts and driver cash. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `taxi` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Taxi and limousine — `/taxi` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Taxi and limousine»
2. **Tabs**: «Today's bookings | Cars and fares | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Button**: «Refresh»
5. **Button**: «New booking» — Reloads the data.
6. **Table**: columns: Time | Booking | Rider | From → To | Class | Driver and car | Status | Fare | 
7. **Button**: «Open»

**Buttons and actions**

- «New booking»
- «Refresh» — Reloads the data.
- «Open»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Time · Booking · Rider · From → To · Class · Driver and car · Status · Fare ·  — 1 rows in the demo data

**Tabs**: «Today's bookings» (default) · [«Cars and fares»](#w-042-t1) · [«Exceptions»](#w-042-t2) · [«Report»](#w-042-t3)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-042-m1 · Dialog "New booking"

![W-042-m1 Dialog "New booking"](../screenshots/annotated/web-ar/W-042-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New booking" on screen [W-042](#w-042). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New booking»
2. **Button**: «✕»
3. **Field or filter**: «Passenger name»
4. **Field or filter**: «Their mobile»
5. **Field or filter**: «حساب شركة بدون (نقدي)»
6. **Button**: «Save the booking»

**Buttons and actions**

- «✕»
- «Save the booking»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Passenger name | text (required) |  |
| Their mobile | text (required) |  |
| Company account | drop-down | None (cash) |
| Pickup: place | text |  |
| Zone | text |  |
| Block | text |  |
| Street | text |  |
| Destination: place | text |  |
| Time | drop-down | Now / Later |
| Class | drop-down | Saloon / 4x4 / Van / Luxury limousine |
| Passengers | number |  |
| Flight number | text |  |
| Fixed fare (KWD) | text |  |
| Notes | text |  |

#### W-042-t1 · Tab "Cars and fares"

![W-042-t1 Tab "Cars and fares"](../screenshots/annotated/web-ar/W-042-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Cars and fares" tab on screen [W-042](#w-042).

**Numbered elements**

1. **Screen title**: «Taxi and limousine»
2. **Tabs**: «Today's bookings | Cars and fares | Exceptions | Report»
3. **Table**: columns: Plate | Status | Class
4. **Field or filter**: «ليست في أسطول التاكسي صالون دفع رباعي فان ليموزين»
5. **Field or filter**: «الفئة صالون دفع رباعي فان ليموزين فاخرة»
6. **Button**: «Save the fare»
7. **Field or filter**: «صالون دفع رباعي فان ليموزين فاخرة»

**Buttons and actions**

- «Save the fare»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Class | drop-down | Saloon / 4x4 / Van / Luxury limousine |
| Flag fall | text (required) |  |
| Per km | text (required) |  |
| Per waiting minute | text |  |
| Minimum | text |  |
| فئة TX-169200 | drop-down | Not in the taxi fleet / Saloon / 4x4 / Van / Luxury limousine |

**Table** (columns): Plate · Status · Class — 1 rows in the demo data

**Table** (columns): Class · Flag fall · Per km · Per waiting minute · Minimum — 1 rows in the demo data

#### W-042-t2 · Tab "Exceptions"

![W-042-t2 Tab "Exceptions"](../screenshots/annotated/web-ar/W-042-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-042](#w-042).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Taxi and limousine»
2. **Tabs**: «Today's bookings | Cars and fares | Exceptions | Report»
3. **Number cards**: «بلا سيارة قبل موعدها بنصف ساعة 0 | سائق متأخر عن الراكب 0 | تعذّرت (آخر 24 ساعة) 0 | مشاوير بلا أجرة 0»

**Number cards**: بلا سيارة قبل موعدها بنصف ساعة 0 · سائق متأخر عن الراكب 0 · تعذّرت (آخر 24 ساعة) 0 · مشاوير بلا أجرة 0

**Empty state as shown**: «لا يوجد»

#### W-042-t3 · Tab "Report"

![W-042-t3 Tab "Report"](../screenshots/annotated/web-ar/W-042-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-042](#w-042).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Taxi and limousine»
2. **Tabs**: «Today's bookings | Cars and fares | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «مشاوير منتهية 0 / 1 | الأجرة (د.ك) 0.000 | نقد مع السائقين 0.000 | على حسابات الشركات 0.000»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Number cards**: مشاوير منتهية 0 / 1 · الأجرة (د.ك) 0.000 · نقد مع السائقين 0.000 · على حسابات الشركات 0.000

**Empty state as shown**: «لا مشاوير»، «لا مشاوير على حسابات»

### W-043 · Tour buses (الحافلات السياحية)

![W-043 Tour buses](../screenshots/annotated/web-en/W-043.png)

| | |
|---|---|
| Reference | W-043 |
| Purpose | Tour buses and charter: Group trips for travel agencies, schools and companies, one or more buses with their driver for the whole trip, itinerary and passenger manifest for border trips, passenger counts and odometer both ways. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `tour` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Tour buses — `/tour` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Tour buses»
2. **Tabs**: «Trips | Exceptions | Report»
3. **Field or filter**: «To»
4. **Field or filter**: «From»
5. **Button**: «Refresh»
6. **Button**: «New trip» — Reloads the data.
7. **Table**: columns: Trip | Customer and group | From → To | Departure | Return | Passengers / seats | Status | 
8. **Button**: «Open»

**Buttons and actions**

- «New trip»
- «Refresh» — Reloads the data.
- «Open»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Trip · Customer and group · From → To · Departure · Return · Passengers / seats · Status ·  — 1 rows in the demo data

**Tabs**: «Trips» (default) · [«Exceptions»](#w-043-t1) · [«Report»](#w-043-t2)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-043-m1 · Dialog "New trip"

![W-043-m1 Dialog "New trip"](../screenshots/annotated/web-ar/W-043-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New trip" on screen [W-043](#w-043). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New trip»
2. **Button**: «✕»
3. **Field or filter**: «العميل — مدرسة الرواد»
4. **Field or filter**: «Group name»
5. **Field or filter**: «— مدرسة الرواد»

**Buttons and actions**

- «✕»
- «Save the trip»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down (required) | — / مدرسة الرواد |
| Group name | text (required) |  |
| Number of passengers | number (required) |  |
| Group leader | text |  |
| Their mobile | text |  |
| Departure | date and time (required) |  |
| Return | date and time (required) |  |
| Cross-border | drop-down | No / Yes (passenger manifest required) |
| Meeting point | text (required) |  |
| Destination | text (required) |  |
| Itinerary (one stop per line) | long text |  |
| Price (KWD) | text |  |
| Deposit (KWD) | text |  |
| Notes | text |  |

#### W-043-t1 · Tab "Exceptions"

![W-043-t1 Tab "Exceptions"](../screenshots/annotated/web-ar/W-043-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-043](#w-043).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Tour buses»
2. **Tabs**: «Trips | Exceptions | Report»
3. **Number cards**: «عادوا بعدد أقل 0 | لم تعد بعد موعد العودة 0 | مقاعد ناقصة قريبًا 0 | كشف ركاب ناقص (حدود) 0»

**Number cards**: عادوا بعدد أقل 0 · لم تعد بعد موعد العودة 0 · مقاعد ناقصة قريبًا 0 · كشف ركاب ناقص (حدود) 0

**Empty state as shown**: «لا يوجد»

#### W-043-t2 · Tab "Report"

![W-043-t2 Tab "Report"](../screenshots/annotated/web-ar/W-043-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-043](#w-043).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Tour buses»
2. **Tabs**: «Trips | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «رحلات 1 | ركاب 45 | أيام الحافلات 1 | المبلغ (د.ك) 0.000»
6. **Table**: columns: Customer | Journeys | Passengers | Buses | Bus days | km | Amount | Deposit

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Customer · Journeys · Passengers · Buses · Bus days · km · Amount · Deposit — 1 rows in the demo data

**Number cards**: رحلات 1 · ركاب 45 · أيام الحافلات 1 · المبلغ (د.ك) 0.000

### W-044 · Oil and gas services (خدمات النفط والغاز)

![W-044 Oil and gas services](../screenshots/annotated/web-en/W-044.png)

| | |
|---|---|
| Reference | W-044 |
| Purpose | Oil and gas services: Journey plans to field sites approved by the journey manager, mandatory driver and vehicle documents per site (H2S and permits), vehicle inspection before departure, periodic check-ins and a late alarm. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `oilgas` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Oil and gas services — `/oilgas` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Oil and gas services»
2. **Tabs**: «Today's trips | Sites | Journey management | Report»
3. **Field or filter**: «Day»
4. **Button**: «Refresh»
5. **Button**: «New journey plan» — Reloads the data.
6. **Table**: columns: Departure | Trip | Site | Purpose | Driver and vehicle | Expected arrival | Check-ins | Status | 
7. **Button**: «Open»

**Buttons and actions**

- «New journey plan»
- «Refresh» — Reloads the data.
- «Open»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Departure · Trip · Site · Purpose · Driver and vehicle · Expected arrival · Check-ins · Status ·  — 1 rows in the demo data

**Tabs**: «Today's trips» (default) · [«Sites»](#w-044-t1) · [«Journey management»](#w-044-t2) · [«Report»](#w-044-t3)

**Notes and restrictions**: Readiness: Needs approval before operation. Safety procedures need approval by a specialist before real operation.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-044-m1 · Dialog "New journey plan"

![W-044-m1 Dialog "New journey plan"](../screenshots/annotated/web-ar/W-044-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New journey plan" on screen [W-044](#w-044). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New journey plan»
2. **Button**: «✕»
3. **Field or filter**: «الموقع — BRG-GC1 · مركز تجميع 1»
4. **Field or filter**: «الغرض نقل طاقم معدات مواد مياه مخلفات أخرى»
5. **Field or filter**: «— BRG-GC1 · مركز تجميع 1»
6. **Button**: «Save the plan»

**Buttons and actions**

- «✕»
- «Save the plan»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Site | drop-down (required) | — / BRG-GC1 · مركز تجميع 1 |
| Purpose | drop-down | Crew transport / Equipment / Materials / Water / Waste / Other |
| From | text (required) |  |
| Departure | date and time (required) |  |
| Expected arrival | date and time (required) |  |
| The vehicle is released at (optional) | date and time |  |
| Passengers | number |  |
| Load | text |  |
| Hazardous materials | drop-down | No / Yes (the driver needs the hazardous materials document) |
| Notes | text |  |

#### W-044-t1 · Tab "Sites"

![W-044-t1 Tab "Sites"](../screenshots/annotated/web-ar/W-044-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Sites" tab on screen [W-044](#w-044).

**Numbered elements**

1. **Screen title**: «Oil and gas services»
2. **Tabs**: «Today's trips | Sites | Journey management | Report»
3. **Table**: columns: Code | Site | Operator | Driver documents | Vehicle documents | Check in every
4. **Field or filter**: «Code»
5. **Field or filter**: «Name»
6. **Field or filter**: «Field»
7. **Button**: «Add the site»

**Buttons and actions**

- «Add the site»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Code | text (required) |  |
| Name | text (required) |  |
| Field | text |  |
| Operator | drop-down | — |
| H2S area | drop-down | No / Yes |
| Check in every (minutes) | number |  |
| H2S course | check box |  |
| Defensive driving | check box |  |
| Site access permit | check box |  |
| Medical fitness | check box |  |
| Driving licence | check box |  |
| Vehicle access sticker | check box |  |
| Technical inspection | check box |  |
| Insurance | check box |  |
| Vehicle registration book | check box |  |

**Table** (columns): Code · Site · Operator · Driver documents · Vehicle documents · Check in every — 1 rows in the demo data

#### W-044-t2 · Tab "Journey management"

![W-044-t2 Tab "Journey management"](../screenshots/annotated/web-ar/W-044-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Journey management" tab on screen [W-044](#w-044).

**Numbered elements**

1. **Screen title**: «Oil and gas services»
2. **Tabs**: «Today's trips | Sites | Journey management | Report»
3. **Number cards**: «بلاغ فائت 0 | تأخرت عن الوصول 0 | بانتظار الاعتماد 0 | فحص فيه خلل (24 ساعة) 0»

**Number cards**: بلاغ فائت 0 · تأخرت عن الوصول 0 · بانتظار الاعتماد 0 · فحص فيه خلل (24 ساعة) 0

**Empty state as shown**: «لا يوجد»

#### W-044-t3 · Tab "Report"

![W-044-t3 Tab "Report"](../screenshots/annotated/web-ar/W-044-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-044](#w-044).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Oil and gas services»
2. **Tabs**: «Today's trips | Sites | Journey management | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «رحلات منتهية 0 / 1 | في الوقت — | ركاب منقولون 0 | حمولات خطرة 0»
6. **Table**: columns: Site | Operator | Journeys | Expired | On time | Late | Passengers | Hazardous

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Site · Operator · Journeys · Expired · On time · Late · Passengers · Hazardous — 1 rows in the demo data

**Number cards**: رحلات منتهية 0 / 1 · في الوقت — · ركاب منقولون 0 · حمولات خطرة 0

### W-045 · Staff transport (نقل الموظفين)

![W-045 Staff transport](../screenshots/annotated/web-en/W-045.png)

| | |
|---|---|
| Reference | W-045 |
| Purpose | Staff transport: Fixed lines with stops and times, daily trips, rider boarding records, a report per customer. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `shuttle` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Staff transport — `/shuttle` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Staff transport»
2. **Tabs**: «Today's trips | Lines and riders | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Button**: «Generate today's trips»
5. **Table**: columns: Departure | Line | Customer | Bus and driver | Status | Passengers | 
6. **Button**: «Passengers»

**Buttons and actions**

- «Generate today's trips»
- «Passengers»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Departure · Line · Customer · Bus and driver · Status · Passengers ·  — 1 rows in the demo data

**Tabs**: «Today's trips» (default) · [«Lines and riders»](#w-045-t1) · [«Exceptions»](#w-045-t2) · [«Report»](#w-045-t3)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-045-t1 · Tab "Lines and riders"

![W-045-t1 Tab "Lines and riders"](../screenshots/annotated/web-ar/W-045-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Lines and riders" tab on screen [W-045](#w-045).

**Numbered elements**

1. **Screen title**: «Staff transport»
2. **Tabs**: «Today's trips | Lines and riders | Exceptions | Report»
3. **Button**: «Add a line»
4. **Table**: columns: Line | Customer | Departure | Days | Stations | Bus and driver | الركاب |
5. **Button**: «Edit»
6. **Button**: «Passengers»

**Buttons and actions**

- «Add a line»
- «Edit»
- «Passengers»

**Table** (columns): Line · Customer · Departure · Days · Stations · Bus and driver · Passengers ·  — 1 rows in the demo data

#### W-045-t2 · Tab "Exceptions"

![W-045-t2 Tab "Exceptions"](../screenshots/annotated/web-ar/W-045-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-045](#w-045).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Staff transport»
2. **Tabs**: «Today's trips | Lines and riders | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Number cards**: «رحلات متأخرة عن الانطلاق 0 | خطوط بلا رحلة 0 | فوق السعة 0 | غياب متكرر 0»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Number cards**: رحلات متأخرة عن الانطلاق 0 · خطوط بلا رحلة 0 · فوق السعة 0 · غياب متكرر 0

**Empty state as shown**: «لا يوجد»

#### W-045-t3 · Tab "Report"

![W-045-t3 Tab "Report"](../screenshots/annotated/web-ar/W-045-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-045](#w-045).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Staff transport»
2. **Tabs**: «Today's trips | Lines and riders | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «رحلات منفذة 0 / 1 | الانطلاق في الموعد — | ركاب منقولون 0 | إشغال المقاعد —»
6. **Table**: columns: Customer | Lines | Trips | Done | Cancelled | Failed | On time | Passengers | Absence | Occupancy

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Customer · Lines · Trips · Done · Cancelled · Failed · On time · Passengers · Absence · Occupancy — 1 rows in the demo data

**Number cards**: رحلات منفذة 0 / 1 · الانطلاق في الموعد — · ركاب منقولون 0 · إشغال المقاعد —

### W-046 · Equipment rental (تأجير المعدات)

![W-046 Equipment rental](../screenshots/annotated/web-en/W-046.png)

| | |
|---|---|
| Reference | W-046 |
| Purpose | Heavy equipment rental: Rental with or without an operator, booked work days, hour meter, daily minimum, hours approval. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `equipment` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Equipment rental — `/equipment` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Equipment rental»
2. **Tabs**: «Work days | Rental contracts | Equipment | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Table**: columns: Contract | Day | Equipment | Customer and site | Operator | Status | Meter | Hours | Approved | 
5. **Button**: «Record and approve»

**Buttons and actions**

- «Record and approve»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Contract · Day · Equipment · Customer and site · Operator · Status · Meter · Hours · Approved ·  — 1 rows in the demo data

**Tabs**: «Work days» (default) · [«Rental contracts»](#w-046-t1) · [«Equipment»](#w-046-t2) · [«Exceptions»](#w-046-t3) · [«Report»](#w-046-t4)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-046-t1 · Tab "Rental contracts"

![W-046-t1 Tab "Rental contracts"](../screenshots/annotated/web-ar/W-046-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Rental contracts" tab on screen [W-046](#w-046).

**Numbered elements**

1. **Screen title**: «Equipment rental»
2. **Tabs**: «Work days | Rental contracts | Equipment | Exceptions | Report»
3. **Button**: «New rental contract»
4. **Table**: columns: Contract | Equipment | Customer and site | Period | Working hours | Pricing | Operator | Status | الساعات |
5. **Button**: «Manage»

**Buttons and actions**

- «New rental contract»
- «Manage»

**Table** (columns): Contract · Equipment · Customer and site · Period · Working hours · Pricing · Operator · Status · Hours ·  — 1 rows in the demo data

#### W-046-t2 · Tab "Equipment"

![W-046-t2 Tab "Equipment"](../screenshots/annotated/web-ar/W-046-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Equipment" tab on screen [W-046](#w-046).

**Numbered elements**

1. **Screen title**: «Equipment rental»
2. **Tabs**: «Work days | Rental contracts | Equipment | Exceptions | Report»
3. **Number cards**: «مؤجَّرة اليوم 1 | في الساحة 0»
4. **Table**: columns: Equipment | Model | Day | Customer and site | until

**Table** (columns): Equipment · Model · Day · Customer and site · until — 1 rows in the demo data

**Number cards**: مؤجَّرة اليوم 1 · في الساحة 0

#### W-046-t3 · Tab "Exceptions"

![W-046-t3 Tab "Exceptions"](../screenshots/annotated/web-ar/W-046-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-046](#w-046).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Equipment rental»
2. **Tabs**: «Work days | Rental contracts | Equipment | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Number cards**: «لم يبدأ العمل بعد 30 دقيقة 1 | أيام بلا مشغّل محجوز 0 | بانتظار الاعتماد 0 | عقود تنتهي خلال 3 أيام 0»
5. **Table**: columns: Contract | Day | Equipment | Customer and site | Operator | Status | Meter | Hours | المعتمد |

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Contract · Day · Equipment · Customer and site · Operator · Status · Meter · Hours · Approved ·  — 1 rows in the demo data

**Number cards**: لم يبدأ العمل بعد 30 دقيقة 1 · أيام بلا مشغّل محجوز 0 · بانتظار الاعتماد 0 · عقود تنتهي خلال 3 أيام 0

**Empty state as shown**: «لا يوجد»

#### W-046-t4 · Tab "Report"

![W-046-t4 Tab "Report"](../screenshots/annotated/web-ar/W-046-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-046](#w-046).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Equipment rental»
2. **Tabs**: «Work days | Rental contracts | Equipment | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «أيام عمل 0 معتمد / 1 | ساعات فعلية 0 | توقف أعطال 0 | ساعات مفوترة معتمدة 0»
6. **Table**: columns: Customer | Days | Approved | Actual | Stop | Billed

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Customer · Days · Approved · Actual · Stop · Billed — 1 rows in the demo data

**Table** (columns): Equipment · Days · Working hours · Actual · Utilisation · Stop — 1 rows in the demo data

**Number cards**: أيام عمل 0 معتمد / 1 · ساعات فعلية 0 · توقف أعطال 0 · ساعات مفوترة معتمدة 0

### W-047 · Cranes and lift plans (الرافعات وخطط الرفع)

![W-047 Cranes and lift plans](../screenshots/annotated/web-en/W-047.png)

| | |
|---|---|
| Reference | W-047 |
| Purpose | Cranes and lifting: A load chart per crane, lift plans with utilisation, approval of critical lifts, inspection, operator and rigger certificates, wind limit at execution. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `cranes` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Cranes and lift plans — `/cranes` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Cranes and lift plans»
2. **Tabs**: «Today's lifts | Cranes and load charts | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Button**: «Refresh»
5. **Button**: «New lift plan» — Reloads the data.
6. **Table**: columns: Time | Plan | Customer and site | Crane | Load | Radius | Utilisation | Status | 
7. **Button**: «Open»

**Buttons and actions**

- «New lift plan»
- «Refresh» — Reloads the data.
- «Open»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Time · Plan · Customer and site · Crane · Load · Radius · Utilisation · Status ·  — 2 rows in the demo data

**Tabs**: «Today's lifts» (default) · [«Cranes and load charts»](#w-047-t1) · [«Exceptions»](#w-047-t2) · [«Report»](#w-047-t3)

**Notes and restrictions**: Readiness: Needs approval before operation. Lifting procedures need approval by a specialist before real operation.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-047-m1 · Dialog "New lift plan"

![W-047-m1 Dialog "New lift plan"](../screenshots/annotated/web-ar/W-047-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New lift plan" on screen [W-047](#w-047). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New lift plan»
2. **Button**: «✕»
3. **Field or filter**: «عقد التأجير — EH-1 · MC-169200 · مقاولات البناء»
4. **Field or filter**: «Day»
5. **Field or filter**: «— EH-1 · MC-169200 · مقاولات البناء»
6. **Button**: «Save the plan»

**Buttons and actions**

- «✕»
- «Save the plan»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Rental contract | drop-down (required) | — / EH-1 · MC-169200 · مقاولات البناء |
| Day | date (required) |  |
| Time | time |  |
| What is lifted | text (required) |  |
| Load with rigging (t) | number (required) |  |
| Radius (m) | number (required) |  |
| Rigger | drop-down (required) | — / الموجّه سالم / مشغّل الرافعة |
| Tandem lift (two cranes) | drop-down | No / Yes |
| Over people or a working facility | drop-down | No / Yes |

#### W-047-t1 · Tab "Cranes and load charts"

![W-047-t1 Tab "Cranes and load charts"](../screenshots/annotated/web-ar/W-047-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Cranes and load charts" tab on screen [W-047](#w-047).

**Numbered elements**

1. **Screen title**: «Cranes and lift plans»
2. **Tabs**: «Today's lifts | Cranes and load charts | Exceptions | Report»
3. **Table**: columns: Crane | Maximum load | Boom | Wind limit | Load chart | شهادة الفحص |
4. **Button**: «Schedule»

**Buttons and actions**

- «Schedule»

**Table** (columns): Crane · Maximum load · Boom · Wind limit · Load chart · Inspection certificate ·  — 1 rows in the demo data

#### W-047-t2 · Tab "Exceptions"

![W-047-t2 Tab "Exceptions"](../screenshots/annotated/web-ar/W-047-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-047](#w-047).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Cranes and lift plans»
2. **Tabs**: «Today's lifts | Cranes and load charts | Exceptions | Report»
3. **Number cards**: «حرجة بلا اعتماد 0 | رفعات أيام سابقة مفتوحة 0 | أُوقفت (يومان) 0 | شهادات رافعات 0»

**Number cards**: حرجة بلا اعتماد 0 · رفعات أيام سابقة مفتوحة 0 · أُوقفت (يومان) 0 · شهادات رافعات 0

**Empty state as shown**: «لا يوجد»

#### W-047-t3 · Tab "Report"

![W-047-t3 Tab "Report"](../screenshots/annotated/web-ar/W-047-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-047](#w-047).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Cranes and lift plans»
2. **Tabs**: «Today's lifts | Cranes and load charts | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «رفعات منفذة 0 / 2 | أُوقفت (منها للرياح) 0 (0) | حرجة منفذة 0 | أثقل رفعة 0 ط»
6. **Table**: columns: Customer | Lifts | Done | Stopped | Critical | Highest utilisation | Heaviest

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Customer · Lifts · Done · Stopped · Critical · Highest utilisation · Heaviest — 1 rows in the demo data

**Number cards**: رفعات منفذة 0 / 2 · أُوقفت (منها للرياح) 0 (0) · حرجة منفذة 0 · أثقل رفعة 0 ط

### W-048 · Waste collection (جمع النفايات)

![W-048 Waste collection](../screenshots/annotated/web-en/W-048.png)

| | |
|---|---|
| Reference | W-048 |
| Purpose | Waste collection and cleaning: Fixed collection lines for compactors, collection points with customer bins, daily rounds, recording each point collected or not with a reason, landfill weighbridge tickets and tonnes. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `waste` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Waste collection — `/waste` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Waste collection»
2. **Tabs**: «Today's patrols | Lines and collection points | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Button**: «Refresh»
5. **Button**: «Generate today's patrols» — Reloads the data.
6. **Table**: columns: Start | Line | Compactor and driver | Status | Checkpoints | Containers | Landfill | 
7. **Button**: «Open»

**Buttons and actions**

- «Generate today's patrols»
- «Refresh» — Reloads the data.
- «Open»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Start · Line · Compactor and driver · Status · Checkpoints · Containers · Landfill ·  — 1 rows in the demo data

**Tabs**: «Today's patrols» (default) · [«Lines and collection points»](#w-048-t1) · [«Exceptions»](#w-048-t2) · [«Report»](#w-048-t3)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-048-t1 · Tab "Lines and collection points"

![W-048-t1 Tab "Lines and collection points"](../screenshots/annotated/web-ar/W-048-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Lines and collection points" tab on screen [W-048](#w-048).

**Numbered elements**

1. **Screen title**: «Waste collection»
2. **Tabs**: «Today's patrols | Lines and collection points | Exceptions | Report»
3. **Button**: «Add a line»
4. **Table**: columns: Code | Line | Start | Days | Compactor and driver | Landfill | النقاط |
5. **Button**: «Checkpoints»
6. **Button**: «Edit»

**Buttons and actions**

- «Add a line»
- «Checkpoints»
- «Edit»

**Table** (columns): Code · Line · Start · Days · Compactor and driver · Landfill · Checkpoints ·  — 1 rows in the demo data

#### W-048-t2 · Tab "Exceptions"

![W-048-t2 Tab "Exceptions"](../screenshots/annotated/web-ar/W-048-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-048](#w-048).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Waste collection»
2. **Tabs**: «Today's patrols | Lines and collection points | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Number cards**: «نقاط لم تُجمع 0 | لم تُجمع جولتين متتاليتين 0 | جولات تأخرت عن البدء 0 | خطوط بلا جولة 0»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Number cards**: نقاط لم تُجمع 0 · لم تُجمع جولتين متتاليتين 0 · جولات تأخرت عن البدء 0 · خطوط بلا جولة 0

**Empty state as shown**: «لا يوجد»

#### W-048-t3 · Tab "Report"

![W-048-t3 Tab "Report"](../screenshots/annotated/web-ar/W-048-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-048](#w-048).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Waste collection»
2. **Tabs**: «Today's patrols | Lines and collection points | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «جولات مكتملة 0 / 1 | نسبة الجمع — | حاويات مفرّغة 0 | أطنان للمردم 0»
6. **Table**: columns: Line | Patrols | Collected | Not collected | Containers | Tickets | Tonnes

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Line · Patrols · Collected · Not collected · Containers · Tickets · Tonnes — 1 rows in the demo data

**Number cards**: جولات مكتملة 0 / 1 · نسبة الجمع — · حاويات مفرّغة 0 · أطنان للمردم 0

**Empty state as shown**: «لا تسجيلات»

### W-049 · Utility works (أعمال المرافق)

![W-049 Utility works](../screenshots/annotated/web-en/W-049.png)

| | |
|---|---|
| Reference | W-049 |
| Purpose | Utilities: power, water and telecom: Field work orders with priority and response time, crews with a car and leader, dig permits, isolation and safety checklist, repair and road reinstatement, response and outage times. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `utilities` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Utility works — `/utilities` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Utility works»
2. **Tabs**: «Work orders | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Button**: «Refresh»
5. **Button**: «New work order» — Reloads the data.
6. **Table**: columns: Order | Work | Site | Report | Arrive by | Crew | Status | 
7. **Button**: «Open»

**Buttons and actions**

- «New work order»
- «Refresh» — Reloads the data.
- «Open»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Order · Work · Site · Report · Arrive by · Crew · Status ·  — 1 rows in the demo data

**Tabs**: «Work orders» (default) · [«Exceptions»](#w-049-t1) · [«Report»](#w-049-t2)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-049-m1 · Dialog "New work order"

![W-049-m1 Dialog "New work order"](../screenshots/annotated/web-ar/W-049-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New work order" on screen [W-049](#w-049). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New work order»
2. **Button**: «✕»
3. **Field or filter**: «الشبكة كهرباء ماء اتصالات»
4. **Field or filter**: «نوع العمل انقطاع إصلاح توصيل جديد عدّاد فحص حفر»
5. **Field or filter**: «كهرباء ماء اتصالات»
6. **Button**: «Save the order»

**Buttons and actions**

- «✕»
- «Save the order»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Network | drop-down | Power / Water / Telecom |
| Work type | drop-down | Outage / Repair / New connection / Odometer / Inspection / Digging |
| Priority | drop-down | Emergency / Urgent / Scheduled |
| Customer | drop-down | — / وزارة الكهرباء والماء |
| Description | text (required) |  |
| Zone | text (required) |  |
| Address | text |  |
| Asset number | text |  |
| Affected subscribers | number |  |
| Reported at | date and time (required) |  |
| Work duration (hours) | number |  |
| Dig permit number | text |  |
| Ends | date |  |

#### W-049-t1 · Tab "Exceptions"

![W-049-t1 Tab "Exceptions"](../screenshots/annotated/web-ar/W-049-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-049](#w-049).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Utility works»
2. **Tabs**: «Work orders | Exceptions | Report»
3. **Number cards**: «تجاوزت موعد الاستجابة 0 | بلا فرقة وتستحق قريبًا 0 | تصاريح حفر 0 | إصلاحات مؤقتة 0»

**Number cards**: تجاوزت موعد الاستجابة 0 · بلا فرقة وتستحق قريبًا 0 · تصاريح حفر 0 · إصلاحات مؤقتة 0

**Empty state as shown**: «لا يوجد»

#### W-049-t2 · Tab "Report"

![W-049-t2 Tab "Report"](../screenshots/annotated/web-ar/W-049-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-049](#w-049).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Utility works»
2. **Tabs**: «Work orders | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «أوامر مغلقة 0 / 1 | ضمن موعد الاستجابة 100% | متوسط الاستجابة — | متوسط الإصلاح —»
6. **Table**: columns: | أوامر | Closed | Response exceeded | Average response | Average repair | Outage minutes × subscribers

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns):  · Orders · Closed · Response exceeded · Average response · Average repair · Outage minutes × subscribers — 1 rows in the demo data

**Table** (columns):  · Orders · Closed · Response exceeded · Average response · Average repair · Outage minutes × subscribers — 1 rows in the demo data

**Number cards**: أوامر مغلقة 0 / 1 · ضمن موعد الاستجابة 100% · متوسط الاستجابة — · متوسط الإصلاح —

### W-050 · Security patrols (الحراسة والدوريات)

![W-050 Security patrols](../screenshots/annotated/web-en/W-050.png)

| | |
|---|---|
| Reference | W-050 |
| Purpose | Security patrols: Customer sites and checkpoints with their codes, daily guard patrols, scan or skip with a reason, incident reports by severity, coverage and exceptions. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `security` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Security patrols — `/security` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Security patrols»
2. **Tabs**: «Today's patrols | Sites and checkpoints | Incidents | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Button**: «Refresh»
5. **Button**: «Generate today's patrols» — Reloads the data.
6. **Table**: columns: Time | Site | Guard | Status | Checkpoints | Incidents | 
7. **Button**: «Open»

**Buttons and actions**

- «Generate today's patrols»
- «Refresh» — Reloads the data.
- «Open»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Time · Site · Guard · Status · Checkpoints · Incidents ·  — 2 rows in the demo data

**Tabs**: «Today's patrols» (default) · [«Sites and checkpoints»](#w-050-t1) · [«Incidents»](#w-050-t2) · [«Exceptions»](#w-050-t3) · [«Report»](#w-050-t4)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-050-t1 · Tab "Sites and checkpoints"

![W-050-t1 Tab "Sites and checkpoints"](../screenshots/annotated/web-ar/W-050-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Sites and checkpoints" tab on screen [W-050](#w-050).

**Numbered elements**

1. **Screen title**: «Security patrols»
2. **Tabs**: «Today's patrols | Sites and checkpoints | Incidents | Exceptions | Report»
3. **Button**: «Add a site»
4. **Table**: columns: Code | Site | Patrol times | Days | Guard | Checkpoints | حوادث مفتوحة |
5. **Button**: «Checkpoints»
6. **Button**: «Edit»

**Buttons and actions**

- «Add a site»
- «Checkpoints»
- «Edit»

**Table** (columns): Code · Site · Patrol times · Days · Guard · Checkpoints · Open incidents ·  — 1 rows in the demo data

#### W-050-t2 · Tab "Incidents"

![W-050-t2 Tab "Incidents"](../screenshots/annotated/web-ar/W-050-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Incidents" tab on screen [W-050](#w-050).

**Numbered elements**

1. **Screen title**: «Security patrols»
2. **Tabs**: «Today's patrols | Sites and checkpoints | Incidents | Exceptions | Report»
3. **Button**: «Refresh» — Reloads the data.
4. **Field or filter**: «الموقع — AVN · الأفنيوز: المواقف»
5. **Field or filter**: «النوع تسلل سرقة حريق أو دخان ضرر أو عطل اشتباه حال»
6. **Button**: «Record»
7. **Field or filter**: «— AVN · الأفنيوز: المواقف»

**Buttons and actions**

- «Refresh» — Reloads the data.
- «Record»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Open only | check box |  |
| Site | drop-down (required) | — / AVN · الأفنيوز: المواقف |
| Type | drop-down | Intrusion / Theft / Fire or smoke / Damage or fault / Suspicion / Medical case / Safety hazard / Other |
| Severity | drop-down | High / Medium / Low |
| Description | text (required) |  |

**Empty state as shown**: «لا حوادث»

#### W-050-t3 · Tab "Exceptions"

![W-050-t3 Tab "Exceptions"](../screenshots/annotated/web-ar/W-050-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-050](#w-050).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Security patrols»
2. **Tabs**: «Today's patrols | Sites and checkpoints | Incidents | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Number cards**: «حوادث مفتوحة 0 | جولات تأخرت عن البدء 0 | نقاط لم تُفحص اليوم 0 | مواقع بلا حارس أو نقاط 0»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Number cards**: حوادث مفتوحة 0 · جولات تأخرت عن البدء 0 · نقاط لم تُفحص اليوم 0 · مواقع بلا حارس أو نقاط 0

**Empty state as shown**: «لا يوجد»

#### W-050-t4 · Tab "Report"

![W-050-t4 Tab "Report"](../screenshots/annotated/web-ar/W-050-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-050](#w-050).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Security patrols»
2. **Tabs**: «Today's patrols | Sites and checkpoints | Incidents | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «جولات مكتملة 0 / 2 | تغطية نقاط التفتيش 0% | جولات متأخرة 0 | حوادث (عالية الخطورة) 0 (0)»
6. **Table**: columns: Site | Patrols | Completed | Late | Coverage | Not checked | Incidents | Open

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Site · Patrols · Completed · Late · Coverage · Not checked · Incidents · Open — 1 rows in the demo data

**Number cards**: جولات مكتملة 0 / 2 · تغطية نقاط التفتيش 0% · جولات متأخرة 0 · حوادث (عالية الخطورة) 0 (0)

**Empty state as shown**: «لا حوادث»

### W-051 · Pest and rodent control (مكافحة الحشرات والقوارض)

![W-051 Pest and rodent control](../screenshots/annotated/web-en/W-051.png)

| | |
|---|---|
| Reference | W-051 |
| Purpose | Pest and rodent control: Pest control orders for homes, restaurants and facilities, a pesticide log with registration numbers, technician licence, quantities used and no-entry time, warranty and revisits, periodic contracts. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `pest` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Pest and rodent control — `/pest` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Pest and rodent control»
2. **Tabs**: «Orders | Pesticide log | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Button**: «Refresh»
5. **Button**: «New pest control order» — Reloads the data.
6. **Table**: columns: Order | Customer and site | Service | Time | Technician | Status | 
7. **Button**: «Open»

**Buttons and actions**

- «New pest control order»
- «Refresh» — Reloads the data.
- «Open»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Order · Customer and site · Service · Time · Technician · Status ·  — 1 rows in the demo data

**Tabs**: «Orders» (default) · [«Pesticide log»](#w-051-t1) · [«Exceptions»](#w-051-t2) · [«Report»](#w-051-t3)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-051-m1 · Dialog "New pest control order"

![W-051-m1 Dialog "New pest control order"](../screenshots/annotated/web-ar/W-051-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New pest control order" on screen [W-051](#w-051). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New pest control order»
2. **Button**: «✕»
3. **Field or filter**: «العميل — مطعم البحر»
4. **Field or filter**: «نوع المنشأة منزل مطعم مكتب مستودع مستشفى أو عيادة»
5. **Field or filter**: «— مطعم البحر»
6. **Button**: «Save the order»

**Buttons and actions**

- «✕»
- «Save the order»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down (required) | — / مطعم البحر |
| Premises type | drop-down | House / Restaurant / Office / Warehouse / Hospital or clinic / School / Other |
| Service | drop-down | Spray / Gel / Baits / Fumigation / Inspection only |
| Cockroaches | check box |  |
| Ants | check box |  |
| Rodents | check box |  |
| Termites | check box |  |
| Bed bugs | check box |  |
| Mosquitoes | check box |  |
| Flies | check box |  |
| Birds | check box |  |
| Scorpions and snakes | check box |  |
| Other | check box |  |
| Zone | text (required) |  |
| Address | text |  |
| Contact phone | text |  |
| Time | date and time (required) |  |
| Duration (minutes) | number |  |
| Warranty (days) | number |  |
| Periodic contract every (days) | number |  |
| Notes for the technician | text |  |

#### W-051-t1 · Tab "Pesticide log"

![W-051-t1 Tab "Pesticide log"](../screenshots/annotated/web-ar/W-051-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Pesticide log" tab on screen [W-051](#w-051).

**Numbered elements**

1. **Screen title**: «Pest and rodent control»
2. **Tabs**: «Orders | Pesticide log | Exceptions | Report»
3. **Table**: columns: Pesticide | Active ingredient | Registration number | Unit | منع الدخول |
4. **Button**: «Deactivate»
5. **Field or filter**: «Pesticide»
6. **Field or filter**: «Active ingredient»
7. **Field or filter**: «Registration number»
8. **Button**: «Add» — Adds a line or record.

**Buttons and actions**

- «Deactivate»
- «Add» — Adds a line or record.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Pesticide | text (required) |  |
| Active ingredient | text |  |
| Registration number | text |  |
| Unit | drop-down | ml / L / g / kg / piece |
| No entry (hours) | number |  |

**Table** (columns): Pesticide · Active ingredient · Registration number · Unit · No entry ·  — 2 rows in the demo data

#### W-051-t2 · Tab "Exceptions"

![W-051-t2 Tab "Exceptions"](../screenshots/annotated/web-ar/W-051-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-051](#w-051).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Pest and rodent control»
2. **Tabs**: «Orders | Pesticide log | Exceptions | Report»
3. **Number cards**: «بلا فني خلال 24 ساعة 0 | تجاوزت موعدها 0 | إعادات زيارة مفتوحة 0 | فنيون بلا ترخيص ساري 0»

**Number cards**: بلا فني خلال 24 ساعة 0 · تجاوزت موعدها 0 · إعادات زيارة مفتوحة 0 · فنيون بلا ترخيص ساري 0

**Empty state as shown**: «لا يوجد»

#### W-051-t3 · Tab "Report"

![W-051-t3 Tab "Report"](../screenshots/annotated/web-ar/W-051-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-051](#w-051).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Pest and rodent control»
2. **Tabs**: «Orders | Pesticide log | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «أوامر مغلقة 0 / 1 | إعادات الزيارة 0 (ضمان 0) | نسبة إعادة الزيارة — | إصابات شديدة 0»
6. **Table**: columns: | أوامر | Closed | Severe infestation

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns):  · Orders · Closed · Severe infestation — 2 rows in the demo data

**Table** (columns):  · Orders · Closed · Severe infestation — 1 rows in the demo data

**Number cards**: أوامر مغلقة 0 / 1 · إعادات الزيارة 0 (ضمان 0) · نسبة إعادة الزيارة — · إصابات شديدة 0

**Empty state as shown**: «لا استخدام»

### W-052 · Landscaping and maintenance (تنسيق الحدائق وصيانتها)

![W-052 Landscaping and maintenance](../screenshots/annotated/web-en/W-052.png)

| | |
|---|---|
| Reference | W-052 |
| Purpose | Landscaping and maintenance: Garden maintenance contracts for villas and compounds, contracted services and visit days, daily crew leader visits, services done and not done with a reason, irrigation network checks and faults, green waste. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `landscape` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Landscaping and maintenance — `/landscape` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Landscaping and maintenance»
2. **Tabs**: «Today's visits | Gardens and contracts | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Button**: «Refresh»
5. **Button**: «Extra visit»
6. **Button**: «Generate today's visits» — Reloads the data.
7. **Table**: columns: Time | Garden | Crew leader | Status | Services | Irrigation | 
8. **Button**: «Open»

**Buttons and actions**

- «Generate today's visits»
- «Extra visit»
- «Refresh» — Reloads the data.
- «Open»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Time · Garden · Crew leader · Status · Services · Irrigation ·  — 1 rows in the demo data

**Tabs**: «Today's visits» (default) · [«Gardens and contracts»](#w-052-t1) · [«Exceptions»](#w-052-t2) · [«Report»](#w-052-t3)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-052-t1 · Tab "Gardens and contracts"

![W-052-t1 Tab "Gardens and contracts"](../screenshots/annotated/web-ar/W-052-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Gardens and contracts" tab on screen [W-052](#w-052).

**Numbered elements**

1. **Screen title**: «Landscaping and maintenance»
2. **Tabs**: «Today's visits | Gardens and contracts | Exceptions | Report»
3. **Button**: «Add a garden»
4. **Table**: columns: Code | Garden | Services | Visit | Crew | أعطال ري |
5. **Button**: «Edit»

**Buttons and actions**

- «Add a garden»
- «Edit»

**Table** (columns): Code · Garden · Services · Visit · Crew · Irrigation faults ·  — 1 rows in the demo data

#### W-052-t2 · Tab "Exceptions"

![W-052-t2 Tab "Exceptions"](../screenshots/annotated/web-ar/W-052-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-052](#w-052).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Landscaping and maintenance»
2. **Tabs**: «Today's visits | Gardens and contracts | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Number cards**: «أعطال ري مفتوحة 0 | زيارات تأخرت عن البدء 0 | خدمات لم تُنفذ (7 أيام) 0 | حدائق اليوم بلا رئيس طاقم 0»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Number cards**: أعطال ري مفتوحة 0 · زيارات تأخرت عن البدء 0 · خدمات لم تُنفذ (7 أيام) 0 · حدائق اليوم بلا رئيس طاقم 0

**Empty state as shown**: «لا يوجد»

#### W-052-t3 · Tab "Report"

![W-052-t3 Tab "Report"](../screenshots/annotated/web-ar/W-052-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-052](#w-052).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Landscaping and maintenance»
2. **Tabs**: «Today's visits | Gardens and contracts | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «زيارات منجزة 0 / 1 | تنفيذ الخدمات المخططة — | أكياس مخلفات خضراء 0 | أعطال ري (مفتوحة) 0 (0)»
6. **Table**: columns: Garden | Visits | Done | Late | Services done | Bags | Irrigation faults

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Garden · Visits · Done · Late · Services done · Bags · Irrigation faults — 1 rows in the demo data

**Number cards**: زيارات منجزة 0 / 1 · تنفيذ الخدمات المخططة — · أكياس مخلفات خضراء 0 · أعطال ري (مفتوحة) 0 (0)

**Empty state as shown**: «لا خدمات»

### W-053 · Car rental (تأجير السيارات)

![W-053 Car rental](../screenshots/annotated/web-en/W-053.png)

| | |
|---|---|
| Reference | W-053 |
| Purpose | Car rental: Bookings and rental contracts, pickup and return with odometer and fuel, kilometre, fuel and damage charges, delivery to the customer, traffic violations. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `rental` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Car rental — `/rental` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Car rental»
2. **Tabs**: «Bookings and contracts | Cars | Violations | Exceptions | Report»
3. **Button**: «New booking»
4. **Field or filter**: «كل الحالات محجوز مع العميل متأخر الإرجاع أُرجعت مل»
5. **Table**: columns: Contract | Car | Renter | Pickup | Return | Price | Status | Total | 
6. **Button**: «Manage»

**Buttons and actions**

- «New booking»
- «Manage»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All statuses / Booked / With the customer / Return overdue / Returned / Cancelled |

**Table** (columns): Contract · Car · Renter · Pickup · Return · Price · Status · Total ·  — 1 rows in the demo data

**Tabs**: «Bookings and contracts» (default) · [«Cars»](#w-053-t1) · [«Violations»](#w-053-t2) · [«Exceptions»](#w-053-t3) · [«Report»](#w-053-t4)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-053-m1 · Dialog "Book a car"

![W-053-m1 Dialog "Book a car"](../screenshots/annotated/web-ar/W-053-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New booking" on screen [W-053](#w-053). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «Book a car»
2. **Button**: «✕»
3. **Field or filter**: «العميل اختر + عميل جديد (فرد) فهد العتيبي»
4. **Field or filter**: «السيارة اختر سيارة RC-169200 سيارة RC-169201»
5. **Field or filter**: «اختر + عميل جديد (فرد) فهد العتيبي»

**Buttons and actions**

- «✕»
- «Book the car»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down (required) | Choose / + عميل جديد (فرد) / فهد العتيبي |
| Car | drop-down (required) | Choose / سيارة RC-169200 / سيارة RC-169201 |
| Name | text (required) |  |
| Phone | text |  |
| Civil ID | text |  |
| Licence number | text (required) |  |
| Licence expiry | date (required) |  |
| Extra driver (optional) | text |  |
| Pickup | date and time (required) |  |
| Return | date and time (required) |  |
| Rate type | drop-down | Daily / Weekly / Monthly |
| Price (KWD) | text (required) |  |
| Km allowed per day | number |  |
| Price per extra km | text |  |
| Price per missing eighth of fuel | text |  |
| Deposit | text |  |
| Notes | text |  |

#### W-053-t1 · Tab "Cars"

![W-053-t1 Tab "Cars"](../screenshots/annotated/web-ar/W-053-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Cars" tab on screen [W-053](#w-053).

**Numbered elements**

1. **Screen title**: «Car rental»
2. **Tabs**: «Bookings and contracts | Cars | Violations | Exceptions | Report»
3. **Number cards**: «مع العملاء 0 | متأخرة الإرجاع 0 | في الفرع 2»
4. **Table**: columns: Car | Year | Meter | Now | Return | Next booking

**Table** (columns): Car · Year · Meter · Now · Return · Next booking — 2 rows in the demo data

**Number cards**: مع العملاء 0 · متأخرة الإرجاع 0 · في الفرع 2

#### W-053-t2 · Tab "Violations"

![W-053-t2 Tab "Violations"](../screenshots/annotated/web-ar/W-053-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Violations" tab on screen [W-053](#w-053).

**Numbered elements**

1. **Screen title**: «Car rental»
2. **Tabs**: «Bookings and contracts | Cars | Violations | Exceptions | Report»
3. **Field or filter**: «السيارة اختر RC-169200 RC-169201»
4. **Field or filter**: «Time of the violation»
5. **Field or filter**: «اختر RC-169200 RC-169201»
6. **Button**: «Record the violation»

**Buttons and actions**

- «Record the violation»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Car | drop-down (required) | Choose / RC-169200 / RC-169201 |
| Time of the violation | date and time (required) |  |
| Amount | text (required) |  |
| Violation number | text |  |
| Description | text |  |

**Empty state as shown**: «لا توجد مخالفات»

#### W-053-t3 · Tab "Exceptions"

![W-053-t3 Tab "Exceptions"](../screenshots/annotated/web-ar/W-053-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-053](#w-053).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Car rental»
2. **Tabs**: «Bookings and contracts | Cars | Violations | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Number cards**: «متأخرة الإرجاع 0 | لم تُستلم في موعدها 0 | استلام / إرجاع اليوم 1 / 0 | مخالفات مفتوحة 0»
5. **Table**: columns: Contract | Car | Renter | Pickup | Return | Price | Status | الإجمالي |

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Contract · Car · Renter · Pickup · Return · Price · Status · Total ·  — 1 rows in the demo data

**Number cards**: متأخرة الإرجاع 0 · لم تُستلم في موعدها 0 · استلام / إرجاع اليوم 1 / 0 · مخالفات مفتوحة 0

**Empty state as shown**: «لا يوجد»، «لا توجد مخالفات»

#### W-053-t4 · Tab "Report"

![W-053-t4 Tab "Report"](../screenshots/annotated/web-ar/W-053-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-053](#w-053).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Car rental»
2. **Tabs**: «Bookings and contracts | Cars | Violations | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «عقود أُغلقت 0 | أيام إيجار 0 | الإيرادات 0.000 KWD | مخالفات على المستأجرين 0.000 KWD»
6. **Table**: columns: Car | Contracts | Rental hours | Utilisation

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Car · Contracts · Rental hours · Utilisation — 2 rows in the demo data

**Number cards**: عقود أُغلقت 0 · أيام إيجار 0 · الإيرادات 0.000 KWD · مخالفات على المستأجرين 0.000 KWD

**Empty state as shown**: «لا توجد عقود مغلقة في الفترة»

### W-054 · Technical service (الصيانة الفنية)

![W-054 Technical service](../screenshots/annotated/web-en/W-054.png)

| | |
|---|---|
| Reference | W-054 |
| Purpose | Technical service: Service calls with priority and response time, technician visits, parts used, preventive maintenance. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `service` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Technical service — `/service` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Technical service»
2. **Tabs**: «Check-ins | Today's board | Preventive maintenance | Exceptions | Report»
3. **Button**: «New call»
4. **Field or filter**: «كل الحالات بانتظار فني زيارة محجوزة الفني في الموق»
5. **Table**: columns: Report | Customer and site | Type | Problem | Priority | Response by | Technician | Status | 
6. **Button**: «Manage»

**Buttons and actions**

- «New call»
- «Manage»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All statuses / Waiting for a technician / Visit booked / Technician on site / Needs another visit / Ready to close / Closed / Cancelled |

**Table** (columns): Report · Customer and site · Type · Problem · Priority · Response by · Technician · Status ·  — 1 rows in the demo data

**Tabs**: «Check-ins» (default) · [«Today's board»](#w-054-t1) · [«Preventive maintenance»](#w-054-t2) · [«Exceptions»](#w-054-t3) · [«Report»](#w-054-t4)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-054-m1 · Dialog "New service call"

![W-054-m1 Dialog "New service call"](../screenshots/annotated/web-ar/W-054-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New call" on screen [W-054](#w-054). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New service call»
2. **Button**: «✕»
3. **Field or filter**: «العميل اختر + عميل جديد (فرد) أم عبدالله»
4. **Field or filter**: «اختر + عميل جديد (فرد) أم عبدالله»
5. **Field or filter**: «Site name»

**Buttons and actions**

- «✕»
- «Open the call»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down (required) | Choose / + عميل جديد (فرد) / أم عبدالله |
| Site name | text |  |
| Zone | text (required) |  |
| Block | text |  |
| Street | text |  |
| Site phone | text |  |
| Trade | drop-down | Air conditioning / Power / Plumbing / Home appliances / Lifts / Generators / Other |
| Type | drop-down | Repair / Install / Preventive maintenance |
| Priority | drop-down | Urgent / Ambient / Low |
| Problem | long text (required) |  |
| Unit: brand | text |  |
| Model | text |  |
| Its location | text |  |

#### W-054-t1 · Tab "Today's board"

![W-054-t1 Tab "Today's board"](../screenshots/annotated/web-ar/W-054-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Today's board" tab on screen [W-054](#w-054).

**Purpose**: Today's work and its status.

**Numbered elements**

1. **Screen title**: «Technical service»
2. **Tabs**: «Check-ins | Today's board | Preventive maintenance | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Table**: columns: —

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Empty state as shown**: «لا يوجد»

#### W-054-t2 · Tab "Preventive maintenance"

![W-054-t2 Tab "Preventive maintenance"](../screenshots/annotated/web-ar/W-054-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Preventive maintenance" tab on screen [W-054](#w-054).

**Numbered elements**

1. **Screen title**: «Technical service»
2. **Tabs**: «Check-ins | Today's board | Preventive maintenance | Exceptions | Report»
3. **Field or filter**: «العميل اختر أم عبدالله»
4. **Field or filter**: «Contract name»
5. **Field or filter**: «اختر أم عبدالله»
6. **Button**: «Save the contract»
7. **Button**: «Create next week's calls»

**Buttons and actions**

- «Save the contract»
- «Create next week's calls»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down (required) | Choose / أم عبدالله |
| Contract name | text (required) |  |
| Trade | drop-down | Air conditioning / Power / Plumbing / Home appliances / Lifts / Generators / Other |
| Site name | text |  |
| Zone | text (required) |  |
| Block | text |  |
| Street | text |  |
| Site phone | text |  |
| Every (days) | number (required) |  |
| First date | date (required) |  |
| Contract ends | date |  |
| What is checked on each visit | text |  |

**Empty state as shown**: «لا توجد عقود صيانة دورية»

#### W-054-t3 · Tab "Exceptions"

![W-054-t3 Tab "Exceptions"](../screenshots/annotated/web-ar/W-054-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-054](#w-054).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Technical service»
2. **Tabs**: «Check-ins | Today's board | Preventive maintenance | Exceptions | Report»
3. **Number cards**: «تجاوزت موعد الاستجابة 0 | بلا فني 0 | تحتاج زيارة أخرى 0 | جاهزة للإغلاق 0»

**Number cards**: تجاوزت موعد الاستجابة 0 · بلا فني 0 · تحتاج زيارة أخرى 0 · جاهزة للإغلاق 0

**Empty state as shown**: «لا يوجد»

#### W-054-t4 · Tab "Report"

![W-054-t4 Tab "Report"](../screenshots/annotated/web-ar/W-054-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-054](#w-054).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Technical service»
2. **Tabs**: «Check-ins | Today's board | Preventive maintenance | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «بلاغات 0 مغلق / 1 | الوصول في الموعد — | إصلاح من أول زيارة — | العمالة + القطع 0.000 KWD»
6. **Table**: columns: Technician | Visits | Fixed | Another visit | Hours on site

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Technician · Visits · Fixed · Another visit · Hours on site — 1 rows in the demo data

**Table** (columns): Trade · Check-ins · Closed · Fixed — 1 rows in the demo data

**Number cards**: بلاغات 0 مغلق / 1 · الوصول في الموعد — · إصلاح من أول زيارة — · العمالة + القطع 0.000 KWD

### W-055 · Furniture moving (نقل الأثاث)

![W-055 Furniture moving](../screenshots/annotated/web-en/W-055.png)

| | |
|---|---|
| Reference | W-055 |
| Purpose | Furniture moving: Moving orders with a survey and item list, a quote and deposit, a truck and crew for moving day, damage claims and ratings. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `moving` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Furniture moving — `/moving` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Furniture moving»
2. **Tabs**: «Moving orders | Today's board | Exceptions | Report»
3. **Button**: «New moving order»
4. **Field or filter**: «كل الحالات بانتظار المعاينة والسعر بانتظار رد العم»
5. **Table**: columns: Order | Customer | From → To | Volume | Moving date | Price | Status | 
6. **Button**: «Manage»

**Buttons and actions**

- «New moving order»
- «Manage»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All statuses / Waiting for survey and price / Waiting for the customer's reply / Waiting for crew booking / Crew booked / Moving / Arrived, ready to close / Closed … |

**Table** (columns): Order · Customer · From → To · Volume · Moving date · Price · Status ·  — 1 rows in the demo data

**Tabs**: «Moving orders» (default) · [«Today's board»](#w-055-t1) · [«Exceptions»](#w-055-t2) · [«Report»](#w-055-t3)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-055-m1 · Dialog "New moving order"

![W-055-m1 Dialog "New moving order"](../screenshots/annotated/web-ar/W-055-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New moving order" on screen [W-055](#w-055). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New moving order»
2. **Button**: «✕»
3. **Field or filter**: «العميل اختر + عميل جديد (فرد) بو فهد»
4. **Field or filter**: «Phone»
5. **Field or filter**: «اختر + عميل جديد (فرد) بو فهد»

**Buttons and actions**

- «✕»
- «Save the order»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down (required) | Choose / + عميل جديد (فرد) / بو فهد |
| Phone | text |  |
| Zone | text (required) |  |
| Block | text |  |
| Street | text |  |
| House | text |  |
| Role | text |  |
| There is a lift | check box |  |
| Volume | drop-down | Room / Studio / 1-bedroom flat / 2-bedroom flat / 3-bedroom flat / 4+ bedroom flat / Villa / house / Office |
| Moving date | date and time (required) |  |
| Packing | check box |  |
| Dismantling and assembly | check box |  |
| Wooden crates | check box |  |
| Storage | check box |  |
| Cleaning | check box |  |
| Notes | long text |  |

#### W-055-t1 · Tab "Today's board"

![W-055-t1 Tab "Today's board"](../screenshots/annotated/web-ar/W-055-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Today's board" tab on screen [W-055](#w-055).

**Purpose**: Today's work and its status.

**Numbered elements**

1. **Screen title**: «Furniture moving»
2. **Tabs**: «Moving orders | Today's board | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Button**: «Manage»

**Buttons and actions**

- «Manage»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

#### W-055-t2 · Tab "Exceptions"

![W-055-t2 Tab "Exceptions"](../screenshots/annotated/web-ar/W-055-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-055](#w-055).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Furniture moving»
2. **Tabs**: «Moving orders | Today's board | Exceptions | Report»
3. **Number cards**: «بلا سعر منذ يومين 0 | قريبة بلا طاقم 0 | عربون غير مدفوع 0 | مطالبات مفتوحة 0»

**Number cards**: بلا سعر منذ يومين 0 · قريبة بلا طاقم 0 · عربون غير مدفوع 0 · مطالبات مفتوحة 0

**Empty state as shown**: «لا يوجد»

#### W-055-t3 · Tab "Report"

![W-055-t3 Tab "Report"](../screenshots/annotated/web-ar/W-055-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-055](#w-055).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Furniture moving»
2. **Tabs**: «Moving orders | Today's board | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «طلبات 0 مغلق / 1 | نسبة قبول العروض 100% | الإيراد 0.000 KWD | متوسط التقييم —»
6. **Table**: columns: Volume | Moves

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Volume · Moves — 1 rows in the demo data

**Number cards**: طلبات 0 مغلق / 1 · نسبة قبول العروض 100% · الإيراد 0.000 KWD · متوسط التقييم —

### W-056 · Containers and ports (الحاويات والموانئ)

![W-056 Containers and ports](../screenshots/annotated/web-en/W-056.png)

| | |
|---|---|
| Reference | W-056 |
| Purpose | Containers and ports: Import and export containers between the port, the yard and the customer, container number confirmation, gate receipt, storage and detention monitoring. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `containers` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Containers and ports — `/containers` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Containers and ports»
2. **Tabs**: «Containers | Where the containers are | Today's trips | Exceptions | Report»
3. **Button**: «New container»
4. **Field or filter**: «كل الحالات بانتظار السحب على الطريق عند العميل أُر»
5. **Table**: columns: Number | Container | Type | Customer | Line and bill of lading | Last free day | Return by | Status | 
6. **Button**: «Manage»

**Buttons and actions**

- «New container»
- «Manage»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Container or B/L number | text |  |
| Status | drop-down | All statuses / Waiting for pickup / On the road / At the customer / Returned, ready to close / Closed / Cancelled |

**Table** (columns): Number · Container · Type · Customer · Line and bill of lading · Last free day · Return by · Status ·  — 1 rows in the demo data

**Tabs**: «Containers» (default) · [«Where the containers are»](#w-056-t1) · [«Today's trips»](#w-056-t2) · [«Exceptions»](#w-056-t3) · [«Report»](#w-056-t4)

**Notes and restrictions**: Readiness: Pilot.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-056-m1 · Dialog "New container"

![W-056-m1 Dialog "New container"](../screenshots/annotated/web-ar/W-056-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New container" on screen [W-056](#w-056). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New container»
2. **Button**: «✕»
3. **Field or filter**: «العميل اختر + عميل جديد شركة الاستيراد»
4. **Field or filter**: «الاتجاه استيراد تصدير نقل داخلي»
5. **Field or filter**: «اختر + عميل جديد شركة الاستيراد»

**Buttons and actions**

- «✕»
- «Save» — Saves the changes.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down (required) | Choose / + عميل جديد / شركة الاستيراد |
| Direction | drop-down | Import / Export / Local move |
| Container number | text (required) |  |
| Size | drop-down | 20 / 40 / 45 |
| Type | drop-down | Dry / High cube / Chilled / Open top / Flat rack / Tanker |
| Port | drop-down | Shuwaikh / Shuaiba / Doha / Other |
| Shipping line | text |  |
| B/L or booking | text |  |
| Seal | text |  |
| Empty yard | text |  |
| Customer site | text |  |
| Zone | text (required) |  |
| Block | text |  |
| Phone | text |  |
| Last day without storage | date |  |
| Return the container by | date |  |

#### W-056-t1 · Tab "Where the containers are"

![W-056-t1 Tab "Where the containers are"](../screenshots/annotated/web-ar/W-056-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Where the containers are" tab on screen [W-056](#w-056).

**Numbered elements**

1. **Screen title**: «Containers and ports»
2. **Tabs**: «Containers | Where the containers are | Today's trips | Exceptions | Report»
3. **Number cards**: «في الميناء أو الساحة 1 | على الطريق 0 | عند العملاء 0»
4. **Table**: columns: Number | Container | Type | Customer | Line and bill of lading | Last free day | Return by | الحالة |
5. **Button**: «Manage»

**Buttons and actions**

- «Manage»

**Table** (columns): Number · Container · Type · Customer · Line and bill of lading · Last free day · Return by · Status ·  — 1 rows in the demo data

**Number cards**: في الميناء أو الساحة 1 · على الطريق 0 · عند العملاء 0

**Empty state as shown**: «لا يوجد»

#### W-056-t2 · Tab "Today's trips"

![W-056-t2 Tab "Today's trips"](../screenshots/annotated/web-ar/W-056-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Today's trips" tab on screen [W-056](#w-056).

**Numbered elements**

1. **Screen title**: «Containers and ports»
2. **Tabs**: «Containers | Where the containers are | Today's trips | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Table**: columns: —

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

#### W-056-t3 · Tab "Exceptions"

![W-056-t3 Tab "Exceptions"](../screenshots/annotated/web-ar/W-056-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-056](#w-056).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Containers and ports»
2. **Tabs**: «Containers | Where the containers are | Today's trips | Exceptions | Report»
3. **Number cards**: «خطر أرضيات 0 | خطر تأخير الإرجاع 0 | جاهزة للسحب من العميل 0 | جاهزة للإغلاق 0»

**Number cards**: خطر أرضيات 0 · خطر تأخير الإرجاع 0 · جاهزة للسحب من العميل 0 · جاهزة للإغلاق 0

**Empty state as shown**: «لا يوجد»

#### W-056-t4 · Tab "Report"

![W-056-t4 Tab "Report"](../screenshots/annotated/web-ar/W-056-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-056](#w-056).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Containers and ports»
2. **Tabs**: «Containers | Where the containers are | Today's trips | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «حاويات 1 (2 TEU) | رحلات منفذة 0 | أيام أرضيات / تأخير 0 / 0 | النقل + الإضافي 0.000 KWD»
6. **Table**: columns: Line | Containers | TEU | Storage days | Detention days

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Line · Containers · TEU · Storage days · Detention days — 1 rows in the demo data

**Number cards**: حاويات 1 (2 TEU) · رحلات منفذة 0 · أيام أرضيات / تأخير 0 / 0 · النقل + الإضافي 0.000 KWD

### W-057 · Water, diesel and fuel tankers (صهاريج المياه والديزل والوقود)

![W-057 Water, diesel and fuel tankers](../screenshots/annotated/web-en/W-057.png)

| | |
|---|---|
| Reference | W-057 |
| Purpose | Water, diesel and fuel tankers: Water and diesel delivery orders by the litre, water and fuel tankers with their capacities, litres filled and unloaded, losses, standing orders. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`), and activity `tankers` must be enabled |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Water, diesel and fuel tankers — `/tankers` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-021](#w-021) |

**Numbered elements in the picture**

1. **Screen title**: «Water, diesel and fuel tankers»
2. **Tabs**: «Orders | Today's board | Standing orders | Tankers | Exceptions | Report»
3. **Button**: «New request»
4. **Table**: columns: Order | Time | Customer and site | Product | Requested | Unloaded | Tanker | Status | 
5. **Button**: «Manage»

**Buttons and actions**

- «New request»
- «Manage»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Order · Time · Customer and site · Product · Requested · Unloaded · Tanker · Status ·  — 1 rows in the demo data

**Tabs**: «Orders» (default) · [«Today's board»](#w-057-t1) · [«Standing orders»](#w-057-t2) · [«Tankers»](#w-057-t3) · [«Exceptions»](#w-057-t4) · [«Report»](#w-057-t5)

**Notes and restrictions**: Readiness: Needs approval before operation. Fuel procedures need approval by a specialist before real operation.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-057-m1 · Dialog "New delivery order"

![W-057-m1 Dialog "New delivery order"](../screenshots/annotated/web-ar/W-057-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New request" on screen [W-057](#w-057). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New delivery order»
2. **Button**: «✕»
3. **Field or filter**: «العميل اختر + عميل جديد (فرد) موقع البناء»
4. **Field or filter**: «اختر + عميل جديد (فرد) موقع البناء»
5. **Field or filter**: «Site»
6. **Button**: «Save the order»

**Buttons and actions**

- «✕»
- «Save the order»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down (required) | Choose / + عميل جديد (فرد) / موقع البناء |
| Site | text |  |
| Zone | text (required) |  |
| Block | text |  |
| Street | text |  |
| Phone | text |  |
| Product | drop-down | Fresh water / Brackish water / Diesel / Kerosene |
| Quantity (L) | number (required) |  |
| From | date and time (required) |  |
| Price per 1000 L (KWD) | text |  |
| Notes | text |  |

#### W-057-t1 · Tab "Today's board"

![W-057-t1 Tab "Today's board"](../screenshots/annotated/web-ar/W-057-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Today's board" tab on screen [W-057](#w-057).

**Purpose**: Today's work and its status.

**Numbered elements**

1. **Screen title**: «Water, diesel and fuel tankers»
2. **Tabs**: «Orders | Today's board | Standing orders | Tankers | Exceptions | Report»
3. **Field or filter**: «Day»
4. **Table**: columns: Order | Time | Customer and site | Product | Requested | Unloaded | Tanker | الحالة |
5. **Button**: «Manage»

**Buttons and actions**

- «Manage»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Day | date |  |

**Table** (columns): Order · Time · Customer and site · Product · Requested · Unloaded · Tanker · Status ·  — 1 rows in the demo data

#### W-057-t2 · Tab "Standing orders"

![W-057-t2 Tab "Standing orders"](../screenshots/annotated/web-ar/W-057-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Standing orders" tab on screen [W-057](#w-057).

**Numbered elements**

1. **Screen title**: «Water, diesel and fuel tankers»
2. **Tabs**: «Orders | Today's board | Standing orders | Tankers | Exceptions | Report»
3. **Field or filter**: «العميل اختر موقع البناء»
4. **Field or filter**: «Site»
5. **Field or filter**: «اختر موقع البناء»
6. **Button**: «Save the standing order»
7. **Button**: «Create today's orders»

**Buttons and actions**

- «Save the standing order»
- «Create today's orders»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down (required) | Choose / موقع البناء |
| Site | text |  |
| Zone | text (required) |  |
| Block | text |  |
| Product | drop-down | Fresh water / Brackish water / Diesel / Kerosene |
| Quantity (L) | number (required) |  |
| Time | time (required) |  |
| Price per 1000 L | text |  |
| Sunday | check box |  |
| Monday | check box |  |
| Tuesday | check box |  |
| Wednesday | check box |  |
| Thursday | check box |  |
| Friday | check box |  |
| Saturday | check box |  |
| Creation day | date |  |

**Empty state as shown**: «لا توجد طلبات ثابتة»

#### W-057-t3 · Tab "Tankers"

![W-057-t3 Tab "Tankers"](../screenshots/annotated/web-ar/W-057-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Tankers" tab on screen [W-057](#w-057).

**Numbered elements**

1. **Screen title**: «Water, diesel and fuel tankers»
2. **Tabs**: «Orders | Today's board | Standing orders | Tankers | Exceptions | Report»
3. **Table**: columns: Plate | Type | السعة |
4. **Field or filter**: «ماء وقود»
5. **Button**: «Refresh» — Reloads the data.

**Buttons and actions**

- «Refresh» — Reloads the data.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| نوع TF-169200 | drop-down | Water / Fuel |
| سعة TF-169200 | number |  |

**Table** (columns): Plate · Type · Capacity ·  — 1 rows in the demo data

#### W-057-t4 · Tab "Exceptions"

![W-057-t4 Tab "Exceptions"](../screenshots/annotated/web-ar/W-057-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Exceptions" tab on screen [W-057](#w-057).

**Purpose**: What needs the office now: delays, no driver or vehicle, refusals, shortages or limits exceeded.

**Numbered elements**

1. **Screen title**: «Water, diesel and fuel tankers»
2. **Tabs**: «Orders | Today's board | Standing orders | Tankers | Exceptions | Report»
3. **Number cards**: «بلا صهريج 0 | متأخرة 0 | تعذّرت 0 | فاقد فوق المسموح 0»

**Number cards**: بلا صهريج 0 · متأخرة 0 · تعذّرت 0 · فاقد فوق المسموح 0

**Empty state as shown**: «لا يوجد»

#### W-057-t5 · Tab "Report"

![W-057-t5 Tab "Report"](../screenshots/annotated/web-ar/W-057-t5.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Report" tab on screen [W-057](#w-057).

**Purpose**: Period summary in numbers, with start and end dates.

**Numbered elements**

1. **Screen title**: «Water, diesel and fuel tankers»
2. **Tabs**: «Orders | Today's board | Standing orders | Tankers | Exceptions | Report»
3. **Field or filter**: «From»
4. **Field or filter**: «To»
5. **Number cards**: «طلبات 0 وُصّل / 1 | لترات مفرّغة 0 لتر | الفاقد 0 لتر | المبلغ 0.000 KWD»
6. **Table**: columns: Product | Orders | Requested | Unloaded | Loss | Amount

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Product · Orders · Requested · Unloaded · Loss · Amount — 1 rows in the demo data

**Table** (columns): Tanker · Journeys · Unloaded · Loss — 1 rows in the demo data

**Number cards**: طلبات 0 وُصّل / 1 · لترات مفرّغة 0 لتر · الفاقد 0 لتر · المبلغ 0.000 KWD

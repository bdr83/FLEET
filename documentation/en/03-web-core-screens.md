# 3. Office dashboard: core screens

Every screen has a reference starting with W. Pictures are real, taken from the platform running locally with the demo companies ("Demo: delivery" for core screens); red numbers point to the elements explained under each picture. A screen's tabs and dialogs are documented under it with sub-numbers (-t for a tab, -m for a dialog).

## 3.1 Operations

### W-001 · Dispatch board (لوحة التوزيع)

![W-001 Dispatch board](../screenshots/annotated/web-en/W-001.png)

| | |
|---|---|
| Reference | W-001 |
| Purpose | The office home page: today's numbers, the queue of tasks waiting for a driver with quick assignment, and the drivers on shift now. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`) |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:assign`) |
| How to open | Sidebar › Operations › Dispatch board — `/` |
| Related screens | [W-002](#w-002), [W-003](#w-003), [W-004](#w-004), [W-008](#w-008) |

**Numbered elements in the picture**

1. **Screen title**: «Dispatch board»
2. **Button**: «Refresh» — Reloads the data.
3. **Button**: «New task»
4. **Number cards**: «Waiting for assignment 1 | In progress 3 | Completed 0 | Failed 0 | Drivers on shift 0 / 1»
5. **Table**: columns: Reference | Time | Details | 
6. **Button**: «Assign» — Assigns the task to the chosen driver and books them and their vehicle.

**Buttons and actions**

- «Refresh» — Reloads the data.
- «New task»
- «Assign» — Assigns the task to the chosen driver and books them and their vehicle.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Date | date |  |

**Table** (columns): Reference · Time · Details ·  — 1 rows in the demo data

**Table** (columns): Driver · Status · Vehicle · Open tasks · Last seen — 1 rows in the demo data

**Number cards**: Waiting for assignment 1 · In progress 3 · Completed 0 · Failed 0 · Drivers on shift 0 / 1

**Notes and restrictions**: Quick assignment books the driver and the vehicle for the task; if either is already booked at that time a "Conflict" error appears. The queue refreshes after each assignment and the task leaves it.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-001 dark mode](../screenshots/web-dark/W-001.png)

</details>

### W-002 · Tasks (المهام)

![W-002 Tasks](../screenshots/annotated/web-en/W-002.png)

| | |
|---|---|
| Reference | W-002 |
| Purpose | All tasks (today's work and earlier) with search by reference, customer or driver, a status filter, and creation of a new task. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`) |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Tasks — `/tasks` |
| Related screens | [W-003](#w-003), [W-001](#w-001), [W-013](#w-013) |

**Numbered elements in the picture**

1. **Screen title**: «Tasks»
2. **Button**: «New task»
3. **Field or filter**: «All statuses Draft Ready Assigned Accepted In prog»
4. **Field or filter**: «Search by reference, customer or driver»
5. **Table**: columns: Reference | Type | Status | Time | Customer | Details | Driver

**Buttons and actions**

- «New task»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Unassigned only | check box |  |
| Search by reference, customer or driver | search |  |
| Status | drop-down | All statuses / Draft / Ready / Assigned / Accepted / In progress / Completed / Reviewed … |

**Table** (columns): Reference · Type · Status · Time · Customer · Details · Driver — 4 rows in the demo data

**Notes and restrictions**: The work type in "New task" lists only the company's enabled activities. The external order number prevents duplicates: sending the same number twice does not create two tasks. Task statuses: draft, ready, assigned, accepted, in progress, completed, reviewed, invoiced, failed, canceled.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-002 dark mode](../screenshots/web-dark/W-002.png)

</details>

#### W-002-m1 · Dialog "New task"

![W-002-m1 Dialog "New task"](../screenshots/annotated/web-ar/W-002-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New task" on screen [W-002](#w-002). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New task»
2. **Button**: «✕»
3. **Field or filter**: «نوع العمل توصيل»
4. **Field or filter**: «External order number (prevents duplicates)»
5. **Field or filter**: «Delivery»

**Buttons and actions**

- «✕»
- «Create» — Creates the record with the entered data.
- «Cancel» — Closes the form without saving.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Work type | drop-down | Delivery |
| External order number (prevents duplicates) | text |  |
| Customer (optional) | drop-down | No customer / متجر العطور |
| From | date and time |  |
| To | date and time |  |
| Zone | text (required) |  |
| Block | text |  |
| Street | text |  |
| Avenue | text |  |
| House | text |  |
| Recipient name | text |  |
| Recipient mobile | text (required) |  |
| Cash on delivery amount (COD) | text |  |
| Delivery fee | text |  |
| Notes | long text |  |
| Save as draft (not shown for dispatch yet) | check box |  |

### W-003 · Task details (تفاصيل المهمة)

![W-003 Task details](../screenshots/annotated/web-en/W-003.png)

| | |
|---|---|
| Reference | W-003 |
| Purpose | Everything about one task: data, address and recipient, driver and vehicle, the timed status history, and the actions allowed in its status. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `tasks:read`) |
| Who can change data | Owner, Admin, Dispatcher, Branch supervisor (`tasks:write`) |
| How to open | Sidebar › Operations › Tasks → a task — `/tasks/40e25ffa-5d25-4e56-aae9-36a9e3273c02` |
| Related screens | [W-002](#w-002), [W-001](#w-001), [W-017](#w-017) |

**Numbered elements in the picture**

1. **Screen title**: «D-16920-0»
2. **Button**: «Unassign»
3. **Button**: «Reassign»
4. **Button**: «Cancel the task»
5. **Button**: «Copy the link»

**Buttons and actions**

- «Reassign»
- «Unassign»
- «Cancel the task»
- «Copy the link»

**Notes and restrictions**: Actions depend on the status: publish a draft, assign or unassign, cancel with a reason (written to the history), review a completed task so it can be invoiced, or reopen it. Every change checks the version number, so if someone else changed it at the same moment you see "Conflict with the current state, refresh the page".

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-003 dark mode](../screenshots/web-dark/W-003.png)

</details>

### W-004 · Live map (الخريطة الحية)

![W-004 Live map](../screenshots/annotated/web-en/W-004.png)

| | |
|---|---|
| Reference | W-004 |
| Purpose | Positions of drivers on shift and of vehicles with tracking devices, with the shift route. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `fleet:read`) |
| How to open | Sidebar › Operations › Live map — `/map` |
| Related screens | [W-001](#w-001), [W-006](#w-006), [W-008](#w-008) |

**Numbered elements in the picture**

1. **Screen title**: «Live map»

**Empty state as shown**: «No driver on shift now»

**Notes and restrictions**: Location is sent by the driver app during a shift only and kept for 90 days. The map refreshes by polling (not a live stream). In this guide's shots the background is grey because the capture environment cannot reach the tile server; on the live site OpenStreetMap tiles show. Commercial use needs a licensed tile provider.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-004 dark mode](../screenshots/web-dark/W-004.png)

</details>

## 3.2 Fleet

### W-005 · Vehicles (المركبات)

![W-005 Vehicles](../screenshots/annotated/web-en/W-005.png)

| | |
|---|---|
| Reference | W-005 |
| Purpose | The company's vehicle register: type, plate, odometer, status, documents, the vehicle profile (contracts, payments, lifecycle) and tracking devices. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `fleet:read`) |
| Who can change data | Owner, Admin (`fleet:write`) |
| How to open | Sidebar › Fleet › Vehicles — `/assets` |
| Related screens | [W-006](#w-006), [W-009](#w-009), [W-010](#w-010), [W-007](#w-007) |

**Numbered elements in the picture**

1. **Screen title**: «Vehicles»
2. **Button**: «Add vehicle»
3. **Field or filter**: «All types Car Motorcycle Van Pickup Truck Concrete»
4. **Field or filter**: «All statuses Available In use Out of service Retir»
5. **Table**: columns: Plate | Type | Model | Year | Odometer (km) | Status | Added

**Buttons and actions**

- «Add vehicle»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All statuses / Available / In use / Out of service / Retired |
| Type | drop-down | All types / Car / Motorcycle / Van / Pickup / Truck / Concrete mixer / Pump … |

**Table** (columns): Plate · Type · Model · Year · Odometer (km) · Status · Added — 1 rows in the demo data

**Notes and restrictions**: The number of vehicles is limited by the subscription plan; past it you see "You reached your plan limit for vehicles". A vehicle with an open critical defect stays "out of service" automatically and cannot be assigned. Amounts in the vehicle profile are shown only to users with billing permission.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-005 dark mode](../screenshots/web-dark/W-005.png)

</details>

#### W-005-m1 · Dialog "Add vehicle"

![W-005-m1 Dialog "Add vehicle"](../screenshots/annotated/web-ar/W-005-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "Add vehicle" on screen [W-005](#w-005). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «Add vehicle»
2. **Button**: «✕»
3. **Field or filter**: «النوع سيارة دراجة نارية فان بيك أب شاحنة خلاطة خرس»
4. **Field or filter**: «Plate number»
5. **Field or filter**: «سيارة دراجة نارية فان بيك أب شاحنة خلاطة خرسانة مض»
6. **Button**: «Save» — Saves the changes.
7. **Button**: «Cancel» — Closes the form without saving.

**Buttons and actions**

- «✕»
- «Save» — Saves the changes.
- «Cancel» — Closes the form without saving.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Type | drop-down | Car / Motorcycle / Van / Pickup / Truck / Concrete mixer / Pump / Trailer … |
| Plate number | text (required) |  |
| Make | text |  |
| Model | text |  |
| Year of manufacture | number |  |
| VIN | text |  |
| Odometer (km) | number |  |
| Chassis number | text |  |
| Colour | text |  |
| Fuel | drop-down | — / Petrol / Diesel / Hybrid / Electric / LPG / Natural gas / No fuel |
| Ownership | drop-down | Owned / Financed / Finance lease / Rented / Customer-owned |
| Department | text |  |
| Payload (kg) | number |  |
| Engine hours | number |  |
| Usual driver | drop-down | — / ناصر المطيري |
| Refrigerated | check box |  |
| Notes | long text |  |

### W-006 · Tracking devices (أجهزة التتبع)

![W-006 Tracking devices](../screenshots/annotated/web-en/W-006.png)

| | |
|---|---|
| Reference | W-006 |
| Purpose | Register GPS devices (IMEI and type), install them on vehicles, and the device key used to send points. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `fleet:read`) |
| Who can change data | Owner, Admin (`fleet:write`) |
| How to open | Sidebar › Fleet › Tracking devices — `/devices` |
| Related screens | [W-005](#w-005), [W-004](#w-004), [W-007](#w-007) |

**Numbered elements in the picture**

1. **Screen title**: «Tracking devices»
2. **Button**: «Add a device»
3. **Field or filter**: «All statuses In stock Installed Faulty Retired»

**Buttons and actions**

- «Add a device»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All statuses / In stock / Installed / Faulty / Retired |

**Empty state as shown**: «No tracking devices yet»

**Notes and restrictions**: Ingest works over HTTP and through the Teltonika gateway (Codec 8/8E), but no real device has been tested yet, and the TCP gateway is off on the server until opening its port is approved. Tracksolid integration waits for API keys.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-006-m1 · Dialog "Add a tracking device"

![W-006-m1 Dialog "Add a tracking device"](../screenshots/annotated/web-ar/W-006-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "Add a device" on screen [W-006](#w-006). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «Add a tracking device»
2. **Button**: «✕»
3. **Field or filter**: «المصنّع Teltonika Jimi IoT Tracksolid Queclink Rup»
4. **Field or filter**: «Model»
5. **Field or filter**: «Teltonika Jimi IoT Tracksolid Queclink Ruptela جها»
6. **Button**: «Add» — Adds a line or record.
7. **Button**: «Cancel» — Closes the form without saving.

**Buttons and actions**

- «✕»
- «Add» — Adds a line or record.
- «Cancel» — Closes the form without saving.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Manufacturer | drop-down | Teltonika / Jimi IoT / Tracksolid / Queclink / Ruptela / Generic device (HTTP) / Other |
| Model | text |  |
| IMEI (15 رقمًا) | text (required) |  |
| Serial number | text |  |
| SIM number | text |  |
| SIM operator | text |  |
| ICCID | text |  |
| Notes | long text |  |

### W-007 · Vehicle alerts (تنبيهات المركبات)

![W-007 Vehicle alerts](../screenshots/annotated/web-en/W-007.png)

| | |
|---|---|
| Reference | W-007 |
| Purpose | Alerts produced from tracking data (speed, zone entry and exit, voltage, disconnection, off-hours use, signal loss) with review, their rules, and geofences. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `fleet:read`) |
| Who can change data | Owner, Admin (`fleet:write`) |
| How to open | Sidebar › Fleet › Vehicle alerts — `/alerts` |
| Related screens | [W-006](#w-006), [W-005](#w-005), [W-004](#w-004) |

**Numbered elements in the picture**

1. **Screen title**: «Vehicle alerts»
2. **Tabs**: «Alerts | Rules | Geofences»
3. **Field or filter**: «All types Overspeed Zone entry Zone exit Device of»
4. **Field or filter**: «Open (0) Reviewed All»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | Open (0) / Reviewed / All |
| Type | drop-down | All types / Overspeed / Zone entry / Zone exit / Device offline / Low battery voltage / Device unplugged / After-hours use |

**Empty state as shown**: «No alerts Open»

**Tabs**: «Alerts» (default) · [«Rules»](#w-007-t1) · [«Geofences»](#w-007-t2)

**Notes and restrictions**: Alerts appear on this page only; sending them by SMS or push is not available yet (no provider). Each rule has a cool-down so the alert does not repeat.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-007-t1 · Tab "Rules"

![W-007-t1 Tab "Rules"](../screenshots/annotated/web-ar/W-007-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Rules" tab on screen [W-007](#w-007).

**Numbered elements**

1. **Screen title**: «Vehicle alerts»
2. **Tabs**: «Alerts | Rules | Geofences»
3. **Button**: «New rule»

**Buttons and actions**

- «New rule»

**Empty state as shown**: «لا توجد قواعد بعد. أضف قاعدة مثل «تجاوز 100 كم/س» أو «خروج من الساحة».»

#### W-007-t2 · Tab "Geofences"

![W-007-t2 Tab "Geofences"](../screenshots/annotated/web-ar/W-007-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Geofences" tab on screen [W-007](#w-007).

**Numbered elements**

1. **Screen title**: «Vehicle alerts»
2. **Tabs**: «Alerts | Rules | Geofences»
3. **Button**: «New zone»

**Buttons and actions**

- «New zone»

**Empty state as shown**: «لا توجد مناطق. أضف الساحة أو المصنع أو مواقع العملاء لتعرف دخول المركبات وخروجها.»

### W-008 · Drivers and workers (السائقون والعاملون)

![W-008 Drivers and workers](../screenshots/annotated/web-en/W-008.png)

| | |
|---|---|
| Reference | W-008 |
| Purpose | Add drivers, couriers and technicians, enable their driver-app sign-in, and manage their status and documents. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `fleet:read`) |
| Who can change data | Owner, Admin (`fleet:write`) |
| How to open | Sidebar › Fleet › Drivers — `/workers` |
| Related screens | [W-009](#w-009), [W-001](#w-001), [D-01](#d-01) |

**Numbered elements in the picture**

1. **Screen title**: «Drivers and workers»
2. **Button**: «Add a driver»
3. **Field or filter**: «All statuses Active On leave Inactive Left»
4. **Table**: columns: Name | Role | Mobile | Driver app | Status | Added

**Buttons and actions**

- «Add a driver»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All statuses / Active / On leave / Inactive / Left |

**Table** (columns): Name · Role · Mobile · Driver app · Status · Added — 1 rows in the demo data

**Notes and restrictions**: Adding a driver with email and password enables their app sign-in at once. Sign-in by mobile number needs an SMS provider (not available yet). The number of drivers is limited by the plan.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-008 dark mode](../screenshots/web-dark/W-008.png)

</details>

#### W-008-m1 · Dialog "Add a driver"

![W-008-m1 Dialog "Add a driver"](../screenshots/annotated/web-ar/W-008-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "Add a driver" on screen [W-008](#w-008). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «Add a driver»
2. **Button**: «✕»
3. **Field or filter**: «Name»
4. **Field or filter**: «الصفة سائق مندوب توصيل فني مشرف حارس»
5. **Field or filter**: «سائق مندوب توصيل فني مشرف حارس»
6. **Button**: «Save» — Saves the changes.
7. **Button**: «Cancel» — Closes the form without saving.

**Buttons and actions**

- «✕»
- «Save» — Saves the changes.
- «Cancel» — Closes the form without saving.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Name | text (required) |  |
| Role | drop-down | driver / Delivery courier / Technician / Supervisor / Guard |
| Mobile | text |  |
| Sign-in email for the driver app | email |  |

### W-009 · Expired and expiring documents (الوثائق المنتهية والقريبة من الانتهاء)

![W-009 Expired and expiring documents](../screenshots/annotated/web-en/W-009.png)

| | |
|---|---|
| Reference | W-009 |
| Purpose | Alerts for vehicle and driver documents (licence, registration, insurance...) that have expired or expire soon. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `fleet:read`) |
| How to open | Sidebar › Fleet › Documents — `/documents` |
| Related screens | [W-005](#w-005), [W-008](#w-008) |

**Numbered elements in the picture**

1. **Screen title**: «Expired and expiring documents»
2. **Field or filter**: «خلال 7 يومًا خلال 30 يومًا خلال 60 يومًا خلال 90 ي»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Duration | drop-down | Within 7 days / Within 30 days / Within 60 days / Within 90 days |

**Empty state as shown**: «No documents expiring within 30 days»

**Notes and restrictions**: Documents are added from the vehicle or driver page; this page collects them. For some activities an expired document blocks assignment (for example a pesticide licence or oil-field site documents).

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

### W-010 · Maintenance (الصيانة)

![W-010 Maintenance](../screenshots/annotated/web-en/W-010.png)

| | |
|---|---|
| Reference | W-010 |
| Purpose | Due maintenance, defects and repair, inspections (pre-trip and others), work orders, and preventive plans by days or kilometres. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `fleet:read`) |
| Who can change data | Owner, Admin (`fleet:write`) |
| How to open | Sidebar › Fleet › Maintenance — `/maintenance` |
| Related screens | [W-011](#w-011), [W-005](#w-005), [W-012](#w-012) |

**Numbered elements in the picture**

1. **Screen title**: «Maintenance»
2. **Button**: «Open a work order»
3. **Tabs**: «Due | Defects and repairs | Inspections | Work orders | Preventive maintenance plans»

**Buttons and actions**

- «Open a work order»

**Empty state as shown**: «No maintenance due within 500 km or 14 days»

**Tabs**: «Due» (default) · [«Defects and repairs»](#w-010-t1) · [«Inspections»](#w-010-t2) · [«Work orders»](#w-010-t3) · [«Preventive maintenance plans»](#w-010-t4)

**Notes and restrictions**: A plan produces due maintenance, from which a work order is opened. A critical defect takes the vehicle out of service until closed. The pre-trip inspection can be made mandatory at shift start. The inspection screen in the driver app has not been tried on a device.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-010-t1 · Tab "Defects and repairs"

![W-010-t1 Tab "Defects and repairs"](../screenshots/annotated/web-ar/W-010-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Defects and repairs" tab on screen [W-010](#w-010).

**Numbered elements**

1. **Screen title**: «Maintenance»
2. **Button**: «Open a work order»
3. **Tabs**: «Due | Defects and repairs | Inspections | Work orders | Preventive maintenance plans»
4. **Field or filter**: «المفتوحة المغلقة الكل»
5. **Button**: «Report a fault»

**Buttons and actions**

- «Open a work order»
- «Report a fault»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | Open / Closed / All |

**Empty state as shown**: «لا عيوب مفتوحة»

#### W-010-t2 · Tab "Inspections"

![W-010-t2 Tab "Inspections"](../screenshots/annotated/web-ar/W-010-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Inspections" tab on screen [W-010](#w-010).

**Numbered elements**

1. **Screen title**: «Maintenance»
2. **Button**: «Open a work order»
3. **Tabs**: «Due | Defects and repairs | Inspections | Work orders | Preventive maintenance plans»
4. **Button**: «Make it mandatory»
5. **Button**: «Record an inspection»

**Buttons and actions**

- «Open a work order»
- «Make it mandatory»
- «Record an inspection»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Failed only | check box |  |

**Empty state as shown**: «لا فحوصات بعد. يجريها السائق من التطبيق قبل بدء الوردية.»

#### W-010-t3 · Tab "Work orders"

![W-010-t3 Tab "Work orders"](../screenshots/annotated/web-ar/W-010-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Work orders" tab on screen [W-010](#w-010).

**Numbered elements**

1. **Screen title**: «Maintenance»
2. **Button**: «Open a work order»
3. **Tabs**: «Due | Defects and repairs | Inspections | Work orders | Preventive maintenance plans»
4. **Field or filter**: «كل الحالات مفتوح قيد العمل منجز ملغى»

**Buttons and actions**

- «Open a work order»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All statuses / Open-ended / In progress / Done / Cancelled |

**Empty state as shown**: «لا توجد أوامر عمل»

#### W-010-t4 · Tab "Preventive maintenance plans"

![W-010-t4 Tab "Preventive maintenance plans"](../screenshots/annotated/web-ar/W-010-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Preventive maintenance plans" tab on screen [W-010](#w-010).

**Numbered elements**

1. **Screen title**: «Maintenance»
2. **Button**: «Open a work order»
3. **Tabs**: «Due | Defects and repairs | Inspections | Work orders | Preventive maintenance plans»
4. **Field or filter**: «المركبة اختر DL-169200»
5. **Field or filter**: «Plan name»
6. **Field or filter**: «اختر DL-169200»
7. **Button**: «Add a plan»

**Buttons and actions**

- «Open a work order»
- «Add a plan»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Vehicle | drop-down (required) | Choose / DL-169200 |
| Plan name | text (required) |  |
| Every how many kilometres | number |  |
| or every how many days | number |  |

**Empty state as shown**: «لا توجد خطط. مثال: تغيير زيت كل 5,000 كم أو 90 يومًا.»

### W-011 · Work order (أمر العمل)

![W-011 Work order](../screenshots/annotated/web-en/W-011.png)

| | |
|---|---|
| Reference | W-011 |
| Purpose | Details of a maintenance order: vehicle, lines (description, quantity, unit cost) and total, and completion. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `fleet:read`) |
| Who can change data | Owner, Admin (`fleet:write`) |
| How to open | Sidebar › Fleet › Maintenance → work order — `/maintenance/202a3ed6-e078-413b-9442-bb4992ce615b` |
| Related screens | [W-010](#w-010), [W-012](#w-012) |

**Numbered elements in the picture**

1. **Screen title**: «WO-2026-00001»
2. **Button**: «Start work»
3. **Button**: «Cancel the order»
4. **Table**: columns: Type | Description | Quantity | Unit price | Amount
5. **Field or filter**: «Description»
6. **Field or filter**: «Type piece Labour Other»
7. **Field or filter**: «piece Labour Other»
8. **Button**: «Add a line»
9. **Button**: «Completed»

**Buttons and actions**

- «Start work»
- «Cancel the order»
- «Add a line»
- «Completed»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Type | drop-down | piece / Labour / Other |
| Description | text (required) |  |
| Quantity | number (required) |  |
| Unit price | text (required) |  |
| Odometer at completion (optional) | number |  |

**Table** (columns): Type · Description · Quantity · Unit price · Amount — 2 rows in the demo data

**Notes and restrictions**: "Done" closes the order and posts its cost as a vehicle expense. Lines cannot be added after completion.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

### W-012 · Expenses (المصروفات)

![W-012 Expenses](../screenshots/annotated/web-en/W-012.png)

| | |
|---|---|
| Reference | W-012 |
| Purpose | Vehicle expenses (fuel, maintenance, fees...) and driver claims waiting for approval. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `fleet:read`) |
| Who can change data | Owner, Admin (`fleet:write`) |
| How to open | Sidebar › Fleet › Expenses — `/expenses` |
| Related screens | [W-010](#w-010), [W-020](#w-020) |

**Numbered elements in the picture**

1. **Screen title**: «Expenses»
2. **Button**: «Record an expense»
3. **Field or filter**: «All categories Fuel Maintenance Tyres Insurance Re»
4. **Field or filter**: «All statuses Waiting for approval Approved Rejecte»

**Buttons and actions**

- «Record an expense»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All statuses / Waiting for approval / Approved / Rejected |
| Class | drop-down | All categories / Fuel / Maintenance / Tyres / Insurance / Record / Violations / Road fees … |

**Empty state as shown**: «No expenses»

**Notes and restrictions**: Driver claims are approved or rejected here. Expenses feed the operating cost report and department charge-back (internal fleet).

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

## 3.3 Customers and finance

### W-013 · Customers (العملاء)

![W-013 Customers](../screenshots/annotated/web-en/W-013.png)

| | |
|---|---|
| Reference | W-013 |
| Purpose | Customer list (companies and individuals) and adding a new customer with its legal entity and contact details. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `customers:read`) |
| Who can change data | Owner, Admin, Accountant (`customers:write`) |
| How to open | Sidebar › Customers and finance › Customers — `/customers` |
| Related screens | [W-014](#w-014), [W-015](#w-015), [W-017](#w-017) |

**Numbered elements in the picture**

1. **Screen title**: «Customers»
2. **Button**: «Add a customer»
3. **Field or filter**: «All statuses Active Temporarily suspended Closed»
4. **Field or filter**: «Search by name, reference or mobile»
5. **Table**: columns: Customer | Reference | Mobile | Payment terms | Credit limit | Status

**Buttons and actions**

- «Add a customer»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Search by name, reference or mobile | search |  |
| Status | drop-down | All statuses / Active / Temporarily suspended / Closed |

**Table** (columns): Customer · Reference · Mobile · Payment terms · Credit limit · Status — 1 rows in the demo data

**Notes and restrictions**: A customer is required for cash on delivery, invoices and contracts. A portal user can be added for the customer from Settings so they follow their orders.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-013 dark mode](../screenshots/web-dark/W-013.png)

</details>

#### W-013-m1 · Dialog "Add a customer"

![W-013-m1 Dialog "Add a customer"](../screenshots/annotated/web-ar/W-013-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "Add a customer" on screen [W-013](#w-013). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «Add a customer»
2. **Button**: «✕»
3. **Field or filter**: «Name»
4. **Field or filter**: «النوع شركة فرد»
5. **Field or filter**: «شركة فرد»
6. **Button**: «Save» — Saves the changes.
7. **Button**: «Cancel» — Closes the form without saving.

**Buttons and actions**

- «✕»
- «Save» — Saves the changes.
- «Cancel» — Closes the form without saving.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Name | text (required) |  |
| Type | drop-down | Company / Individual |
| Reference | text |  |
| Commercial registration | text |  |
| Mobile | text |  |
| Email | email |  |
| Payment terms (days) | number |  |
| Credit limit | text |  |
| Notes | long text |  |

### W-014 · Customer profile (ملف العميل)

![W-014 Customer profile](../screenshots/annotated/web-en/W-014.png)

| | |
|---|---|
| Reference | W-014 |
| Purpose | Customer data, its sites (pick-up and delivery addresses), and its tasks and contracts. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `customers:read`) |
| Who can change data | Owner, Admin, Accountant (`customers:write`) |
| How to open | Sidebar › Customers and finance › Customers → a customer — `/customers/e88ab965-ab62-4902-9eef-482c5275c44d` |
| Related screens | [W-013](#w-013), [W-015](#w-015), [W-019](#w-019) |

**Numbered elements in the picture**

1. **Screen title**: «متجر العطور»
2. **Button**: «Statement»
3. **Button**: «Edit»
4. **Button**: «New contract»
5. **Button**: «Add a site»

**Buttons and actions**

- «Statement»
- «Edit»
- «New contract»
- «Add a site»

**Empty state as shown**: «No contracts»، «No sites (branches, warehouses, construction sites)»

**Notes and restrictions**: Saved sites are picked when creating tasks instead of typing the address each time.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-014-m1 · Dialog "Add a site"

![W-014-m1 Dialog "Add a site"](../screenshots/annotated/web-ar/W-014-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "Add a site" on screen [W-014](#w-014). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «Add a site»
2. **Button**: «✕»
3. **Field or filter**: «Site name»
4. **Field or filter**: «Address»
5. **Field or filter**: «Latitude»
6. **Button**: «Save» — Saves the changes.
7. **Button**: «Cancel» — Closes the form without saving.

**Buttons and actions**

- «✕»
- «Save» — Saves the changes.
- «Cancel» — Closes the form without saving.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Site name | text (required) |  |
| Address | text |  |
| Latitude | text |  |
| Longitude | text |  |
| Contact | text |  |
| Contact's mobile | text |  |

### W-015 · Contracts (العقود)

![W-015 Contracts](../screenshots/annotated/web-en/W-015.png)

| | |
|---|---|
| Reference | W-015 |
| Purpose | Price contracts with customers (draft, active, ended) and creating a new contract. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `customers:read`) |
| Who can change data | Owner, Admin, Accountant (`customers:write`) |
| How to open | Sidebar › Customers and finance › Contracts — `/contracts` |
| Related screens | [W-016](#w-016), [W-013](#w-013), [W-017](#w-017) |

**Numbered elements in the picture**

1. **Screen title**: «Contracts»
2. **Button**: «New contract»
3. **Field or filter**: «All statuses Draft Active Suspended Ended»

**Buttons and actions**

- «New contract»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All statuses / Draft / Active / Suspended / Ended |

**Empty state as shown**: «No contracts»

**Notes and restrictions**: A contract starts as a draft; once activated its prices are frozen and no longer change on the tasks linked to it.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

#### W-015-m1 · Dialog "New contract"

![W-015-m1 Dialog "New contract"](../screenshots/annotated/web-ar/W-015-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New contract" on screen [W-015](#w-015). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New contract»
2. **Button**: «✕»
3. **Field or filter**: «العميل اختر العميل متجر العطور»
4. **Field or filter**: «اختر العميل متجر العطور»
5. **Field or filter**: «Code (optional)»
6. **Button**: «Create the draft»
7. **Button**: «Cancel» — Closes the form without saving.

**Buttons and actions**

- «✕»
- «Create the draft»
- «Cancel» — Closes the form without saving.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down (required) | Choose the customer / متجر العطور |
| Code (optional) | text |  |
| Payment terms (taken from the customer if left empty) | number |  |
| Starts on | date (required) |  |
| Ends on (optional) | date |  |
| Notes | long text |  |

### W-016 · Contract details (تفاصيل العقد)

![W-016 Contract details](../screenshots/annotated/web-en/W-016.png)

| | |
|---|---|
| Reference | W-016 |
| Purpose | The contract's price list per work type, activation, and the price calculator. |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor (permission `customers:read`) |
| Who can change data | Owner, Admin, Accountant (`customers:write`) |
| How to open | Sidebar › Customers and finance › Contracts → a contract — `/contracts/dbb9346c-ff26-4abc-afbf-b663c62744b0` |
| Related screens | [W-015](#w-015), [W-017](#w-017) |

**Numbered elements in the picture**

1. **Screen title**: «C-DBB9346C»
2. **Button**: «Suspend»
3. **Button**: «End the contract»
4. **Table**: columns: Work type | Unit | Price | Included quantity | Minimum | Description
5. **Field or filter**: «Task»
6. **Field or filter**: «Work type Delivery»
7. **Field or filter**: «Delivery»
8. **Button**: «Calculate»

**Buttons and actions**

- «Suspend»
- «End the contract»
- «Calculate»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Work type | drop-down | Delivery |
| Task | text |  |

**Table** (columns): Work type · Unit · Price · Included quantity · Minimum · Description — 1 rows in the demo data

**Notes and restrictions**: Prices cannot be added or changed after "Activate contract". The calculator shows the price of a sample task under the contract.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

### W-017 · Invoices (الفواتير)

![W-017 Invoices](../screenshots/annotated/web-en/W-017.png)

| | |
|---|---|
| Reference | W-017 |
| Purpose | Invoice list (draft, issued, partly or fully paid, void) and creating an invoice from a customer's reviewed tasks. |
| Allowed users | Owner, Admin, Accountant (permission `billing:read`) |
| Who can change data | Owner, Accountant (`billing:write`) |
| How to open | Sidebar › Customers and finance › Invoices — `/invoices` |
| Related screens | [W-018](#w-018), [W-019](#w-019), [W-003](#w-003) |

**Numbered elements in the picture**

1. **Screen title**: «Invoices»
2. **Button**: «New invoice»
3. **Field or filter**: «All statuses Draft Issued Partly paid Paid Cancell»

**Buttons and actions**

- «New invoice»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All statuses / Draft / Issued / Partly paid / Paid / Cancelled |

**Empty state as shown**: «No invoices. An invoice is built from the customer's completed and reviewed tasks over a period.»

**Notes and restrictions**: An invoice takes only tasks in "reviewed" status. Tax is set per legal entity and defaults to zero.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-017 dark mode](../screenshots/web-dark/W-017.png)

</details>

#### W-017-m1 · Dialog "New invoice"

![W-017-m1 Dialog "New invoice"](../screenshots/annotated/web-ar/W-017-m1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click "New invoice" on screen [W-017](#w-017). Close it with ×, "Cancel" or the Esc key without saving.

**Expected result**: On save the record is created and appears in the list. The browser blocks empty required fields, and server errors appear inside the dialog without closing it.

**Numbered elements**

1. **Screen title**: «New invoice»
2. **Button**: «✕»
3. **Field or filter**: «العميل اختر العميل متجر العطور»
4. **Field or filter**: «اختر العميل متجر العطور»
5. **Field or filter**: «From»
6. **Button**: «Create the draft»
7. **Button**: «Cancel» — Closes the form without saving.

**Buttons and actions**

- «✕»
- «Create the draft»
- «Cancel» — Closes the form without saving.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down (required) | Choose the customer / متجر العطور |
| From | date (required) |  |
| To | date (required) |  |
| Notes shown on the invoice | long text |  |

### W-018 · Invoice details (تفاصيل الفاتورة)

![W-018 Invoice details](../screenshots/annotated/web-en/W-018.png)

| | |
|---|---|
| Reference | W-018 |
| Purpose | Invoice lines (from tasks and manual), issuing with a sequential number INV-year-number, printing, and voiding. |
| Allowed users | Owner, Admin, Accountant (permission `billing:read`) |
| Who can change data | Owner, Accountant (`billing:write`) |
| How to open | Sidebar › Customers and finance › Invoices → an invoice — `/invoices/9e97c17a-fbea-4266-8313-fa8f9a2788b6` |
| Related screens | [W-017](#w-017), [W-019](#w-019) |

**Numbered elements in the picture**

1. **Screen title**: «INV-2026-00001»
2. **Button**: «Print / PDF»
3. **Button**: «Cancel» — Closes the form without saving.
4. **Table**: columns: Description | Unit | Quantity | Price | Amount
5. **Button**: «Record a payment for this invoice»

**Buttons and actions**

- «Print / PDF»
- «Cancel» — Closes the form without saving.
- «Record a payment for this invoice»

**Table** (columns): Description · Unit · Quantity · Price · Amount — 1 rows in the demo data

**Notes and restrictions**: After issuing, lines cannot be edited; to correct, void it (its ledger entry is reversed) and create a new invoice.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

### W-019 · Receivables and collection (الذمم والتحصيل)

![W-019 Receivables and collection](../screenshots/annotated/web-en/W-019.png)

| | |
|---|---|
| Reference | W-019 |
| Purpose | Receivables ageing, payments and their allocation to invoices, customer statements, the cash-on-delivery cycle (driver → office → merchant), merchant statements, and the trial balance. |
| Allowed users | Owner, Admin, Accountant (permission `billing:read`) |
| Who can change data | Owner, Accountant (`billing:write`) |
| How to open | Sidebar › Customers and finance › Receivables — `/receivables` |
| Related screens | [W-017](#w-017), [W-014](#w-014) |

**Numbered elements in the picture**

1. **Screen title**: «Receivables»
2. **Tabs**: «Receivables ageing | Batches | Statement | Cash on delivery | Merchant statements | Trial balance»

**Empty state as shown**: «No open receivables»

**Tabs**: «Receivables ageing» (default) · [«Batches»](#w-019-t1) · [«Statement»](#w-019-t2) · [«Cash on delivery»](#w-019-t3) · [«Merchant statements»](#w-019-t4) · [«Trial balance»](#w-019-t5)

**Notes and restrictions**: The ledger is append-only: reversing a payment adds an opposite entry and deletes nothing. The platform does not hold customer funds; it records what was collected and handed over.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-019 dark mode](../screenshots/web-dark/W-019.png)

</details>

#### W-019-t1 · Tab "Batches"

![W-019-t1 Tab "Batches"](../screenshots/annotated/web-ar/W-019-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Batches" tab on screen [W-019](#w-019).

**Numbered elements**

1. **Screen title**: «Receivables»
2. **Tabs**: «Receivables ageing | Batches | Statement | Cash on delivery | Merchant statements | Trial balance»
3. **Button**: «Record a payment»

**Buttons and actions**

- «Record a payment»

**Empty state as shown**: «لا توجد دفعات»

#### W-019-t2 · Tab "Statement"

![W-019-t2 Tab "Statement"](../screenshots/annotated/web-ar/W-019-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Statement" tab on screen [W-019](#w-019).

**Numbered elements**

1. **Screen title**: «Receivables»
2. **Tabs**: «Receivables ageing | Batches | Statement | Cash on delivery | Merchant statements | Trial balance»
3. **Field or filter**: «اختر العميل متجر العطور»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Customer | drop-down | Choose the customer / متجر العطور |
| From | date |  |
| To | date |  |

#### W-019-t3 · Tab "Cash on delivery"

![W-019-t3 Tab "Cash on delivery"](../screenshots/annotated/web-ar/W-019-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Cash on delivery" tab on screen [W-019](#w-019).

**Numbered elements**

1. **Screen title**: «Receivables»
2. **Tabs**: «Receivables ageing | Batches | Statement | Cash on delivery | Merchant statements | Trial balance»

**Empty state as shown**: «لا يوجد نقد غير مسلَّم»، «لا يوجد مستحق»

#### W-019-t4 · Tab "Merchant statements"

![W-019-t4 Tab "Merchant statements"](../screenshots/annotated/web-ar/W-019-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Merchant statements" tab on screen [W-019](#w-019).

**Numbered elements**

1. **Screen title**: «Receivables»
2. **Tabs**: «Receivables ageing | Batches | Statement | Cash on delivery | Merchant statements | Trial balance»
3. **Button**: «New statement»
4. **Field or filter**: «كل الحالات مسودة معتمد، بانتظار التحويل محوَّل ملغ»

**Buttons and actions**

- «New statement»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Status | drop-down | All statuses / Draft / Approved, waiting for transfer / Transferred / Cancelled |

**Empty state as shown**: «لا توجد كشوف»

#### W-019-t5 · Tab "Trial balance"

![W-019-t5 Tab "Trial balance"](../screenshots/annotated/web-ar/W-019-t5.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Trial balance" tab on screen [W-019](#w-019).

**Numbered elements**

1. **Screen title**: «Receivables»
2. **Tabs**: «Receivables ageing | Batches | Statement | Cash on delivery | Merchant statements | Trial balance»

**Empty state as shown**: «لا توجد قيود بعد»

## 3.4 Analysis and setup

### W-020 · Reports (التقارير)

![W-020 Reports](../screenshots/annotated/web-en/W-020.png)

| | |
|---|---|
| Reference | W-020 |
| Purpose | Tasks by day, driver performance, fleet utilisation and operating costs for a period you choose, with CSV export. |
| Allowed users | Owner, Admin, Dispatcher, Accountant (permission `reports:read`) |
| How to open | Sidebar › Analysis and setup › Reports — `/reports` |
| Related screens | [W-002](#w-002), [W-012](#w-012) |

**Numbered elements in the picture**

1. **Screen title**: «Reports»
2. **Tabs**: «Tasks | Driver performance | Fleet utilisation | Operating costs»
3. **Field or filter**: «حسب اليوم حسب السائق حسب الفرع»
4. **Button**: «Download CSV» — Downloads the report data as a CSV file for the chosen period.
5. **Table**: columns: Item | Total | Completed | Failed | Cancelled | Open | On time | Average completion (min)

**Buttons and actions**

- «Download CSV» — Downloads the report data as a CSV file for the chosen period.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |
| Group by | drop-down | By day / By driver / By branch |

**Table** (columns): Item · Total · Completed · Failed · Cancelled · Open · On time · Average completion (min) — 1 rows in the demo data

**Tabs**: «Tasks» (default) · [«Driver performance»](#w-020-t1) · [«Fleet utilisation»](#w-020-t2) · [«Operating costs»](#w-020-t3)

**Notes and restrictions**: CSV export saves a file that opens in Excel. There is no PDF export for reports at the moment.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-020 dark mode](../screenshots/web-dark/W-020.png)

</details>

#### W-020-t1 · Tab "Driver performance"

![W-020-t1 Tab "Driver performance"](../screenshots/annotated/web-ar/W-020-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Driver performance" tab on screen [W-020](#w-020).

**Numbered elements**

1. **Screen title**: «Reports»
2. **Tabs**: «Tasks | Driver performance | Fleet utilisation | Operating costs»
3. **Button**: «Download CSV» — Downloads the report data as a CSV file for the chosen period.
4. **Table**: columns: Driver | Completed | Failed | On time | Shift hours | km

**Buttons and actions**

- «Download CSV» — Downloads the report data as a CSV file for the chosen period.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Driver · Completed · Failed · On time · Shift hours · km — 1 rows in the demo data

#### W-020-t2 · Tab "Fleet utilisation"

![W-020-t2 Tab "Fleet utilisation"](../screenshots/annotated/web-ar/W-020-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Fleet utilisation" tab on screen [W-020](#w-020).

**Numbered elements**

1. **Screen title**: «Reports»
2. **Tabs**: «Tasks | Driver performance | Fleet utilisation | Operating costs»
3. **Button**: «Download CSV» — Downloads the report data as a CSV file for the chosen period.
4. **Table**: columns: Vehicle | Type | Shifts | Hours | Utilisation | km

**Buttons and actions**

- «Download CSV» — Downloads the report data as a CSV file for the chosen period.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |

**Table** (columns): Vehicle · Type · Shifts · Hours · Utilisation · km — 1 rows in the demo data

#### W-020-t3 · Tab "Operating costs"

![W-020-t3 Tab "Operating costs"](../screenshots/annotated/web-ar/W-020-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Operating costs" tab on screen [W-020](#w-020).

**Numbered elements**

1. **Screen title**: «Reports»
2. **Tabs**: «Tasks | Driver performance | Fleet utilisation | Operating costs»
3. **Field or filter**: «حسب المركبة حسب الفئة»
4. **Button**: «Download CSV» — Downloads the report data as a CSV file for the chosen period.

**Buttons and actions**

- «Download CSV» — Downloads the report data as a CSV file for the chosen period.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |
| Group by | drop-down | By vehicle / By category |

**Empty state as shown**: «لا توجد بيانات في هذه الفترة»

### W-021 · Settings (الإعدادات)

![W-021 Settings](../screenshots/annotated/web-en/W-021.png)

| | |
|---|---|
| Reference | W-021 |
| Purpose | Company settings: billing, enabled activities, users, roles and invitations, branches, audit log, subscription, and My account (password, two-step verification, sessions). |
| Allowed users | Owner, Admin, Dispatcher, Accountant, Branch supervisor, Technical expert (permission `org:read`) |
| Who can change data | Owner, Admin (`org:write`) |
| How to open | Sidebar › Analysis and setup › Settings — `/settings` |
| Related screens | [S-010](#s-010), [W-008](#w-008) |

**Numbered elements in the picture**

1. **Screen title**: «Settings»
2. **Tabs**: «Company and billing | Activities | Users and permissions | Branches | Audit log | Subscription | My account»
3. **Field or filter**: «Tax rate on invoices %»
4. **Field or filter**: «Invoice number prefix»
5. **Field or filter**: «Tax number»
6. **Button**: «Save» — Saves the changes.

**Buttons and actions**

- «Save» — Saves the changes.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Tax rate on invoices % | number |  |
| Tax number | text |  |
| Invoice number prefix | text |  |

**Tabs**: «Company and billing» (default) · [«Activities»](#w-021-t1) · [«Users and permissions»](#w-021-t2) · [«Branches»](#w-021-t3) · [«Audit log»](#w-021-t4) · [«Subscription»](#w-021-t5) · [«My account»](#w-021-t6)

**Notes and restrictions**: Enabling an activity adds its screen to the menu. Allowed activities are set by the plan. A user is added directly with a temporary password (changed at first sign-in) or by an invitation link valid for 7 days. The audit log is read-only.

**States**: while loading, "Loading…" shows. With no data, an empty-state line explains it. On error a red box shows a clear message: "You don't have permission for this action" (403), "Not found or outside your scope" (404), "Conflict…" (409), "Too many attempts, wait a little" (429), "Server error, try again" (500), or "You reached your plan limit…" (402). On success the form closes and the list refreshes.

<details><summary>Dark mode</summary>

![W-021 dark mode](../screenshots/web-dark/W-021.png)

</details>

#### W-021-t1 · Tab "Activities"

![W-021-t1 Tab "Activities"](../screenshots/annotated/web-ar/W-021-t1.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Activities" tab on screen [W-021](#w-021).

**Numbered elements**

1. **Screen title**: «Settings»
2. **Tabs**: «Company and billing | Activities | Users and permissions | Branches | Audit log | Subscription | My account»
3. **Button**: «Save» — Saves the changes.

**Buttons and actions**

- «Save» — Saves the changes.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| توصيل الطلبات والمندوبين · القطاع 1 طلبات توصيل، تتبع للمستلم، COD، عمولات | check box |  |
| توفير السائقين والمندوبين · القطاع 14 إسناد سائقين لعملاء، حضور، كشوف ساعات | check box |  |
| الخرسانة الجاهزة · القطاع 20 طلبات صب، خلاطات، تذاكر، انتظار | check box |  |
| أسطول الشركة الداخلي · القطاع 21 طلبات مركبات للموظفين، اعتماد، تكلفة الكيلومتر | check box |  |
| التوزيع اليومي (مصانع، مطاعم، تجزئة) · القطاع 29 مسارات توزيع، مرتجعات، تسوية نق | check box |  |
| الشحن والنقل البري · القطاع 2 تجريبي أوامر نقل، شاحنات ومقطورات، ناقلون من الباط | check box |  |
| التوزيع الغذائي والتبريد · القطاع 3 تجريبي مسارات مبردة ومجمدة، نوافذ تسليم، قرا | check box |  |
| البريد والشحن السريع · القطاع 4 تجريبي بوليصات ومحطات، مسح الباركود، محاولات الت | check box |  |
| نقل الأثاث · القطاع 5 تجريبي طلبات نقل بمعاينة وقائمة أغراض، عرض سعر وعربون، شاح | check box |  |
| الحاويات والموانئ · القطاع 6 تجريبي حاويات استيراد وتصدير بين الميناء والساحة وا | check box |  |
| المستودعات والتخزين · القطاع 8 تجريبي مواقع تخزين، استلام وصرف، أقدم صلاحية أولً | check box |  |
| شحن التجارة الإلكترونية · القطاع 9 تجريبي متاجر ترسل طلباتها بمفتاح API أو ملف، | check box |  |
| نقل الموظفين · القطاع 11 تجريبي خطوط ثابتة بمحطات ومواعيد، رحلات يومية، تسجيل صع | check box |  |
| التاكسي والليموزين · القطاع 12 تجريبي حجوزات فورية ومسبقة ورحلات مطار، فئات سيار | check box |  |
| الحافلات السياحية والتأجير · القطاع 13 تجريبي رحلات مجموعات لمكاتب السياحة والمد | check box |  |
| تأجير المعدات الثقيلة · القطاع 16 تجريبي تأجير بمشغّل أو بدونه، أيام عمل محجوزة، | check box |  |
| تأجير السيارات · القطاع 17 تجريبي حجوزات وعقود إيجار، استلام وإرجاع بالعدّاد وال | check box |  |
| الصيانة الفنية · القطاع 22 تجريبي بلاغات صيانة بأولوية وموعد استجابة، زيارات الف | check box |  |
| جمع النفايات والتنظيف · القطاع 23 تجريبي خطوط جمع ثابتة لكابسات النفايات، نقاط ج | check box |  |
| المرافق: الكهرباء والماء والاتصالات · القطاع 24 تجريبي أوامر عمل ميدانية بأولوية | check box |  |
| الحراسة والدوريات · القطاع 25 تجريبي مواقع العملاء ونقاط التفتيش برموزها، جولات | check box |  |
| مكافحة الحشرات والقوارض · القطاع 26 تجريبي أوامر المكافحة للمنازل والمطاعم والمن | check box |  |
| تنسيق الحدائق وصيانتها · القطاع 27 تجريبي عقود صيانة حدائق الفلل والمجمعات، الخد | check box |  |
| صهاريج المياه والديزل والوقود · القطاع 7 يحتاج اعتماد طلبات توصيل الماء والديزل | check box |  |
| النقل المدرسي · القطاع 10 يحتاج اعتماد خطوط صباحية وظهرية، طلاب وأولياء أمور، مش | check box |  |
| خدمات النفط والغاز · القطاع 18 يحتاج اعتماد خطط رحلات لمواقع الحقول باعتماد مدير | check box |  |
| الرافعات ورفعات المعدات · القطاع 19 يحتاج اعتماد جدول الحمولة لكل رافعة، خطة رفع | check box |  |

#### W-021-t2 · Tab "Users and permissions"

![W-021-t2 Tab "Users and permissions"](../screenshots/annotated/web-ar/W-021-t2.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Users and permissions" tab on screen [W-021](#w-021).

**Numbered elements**

1. **Screen title**: «Settings»
2. **Tabs**: «Company and billing | Activities | Users and permissions | Branches | Audit log | Subscription | My account»
3. **Button**: «Add a user»
4. **Table**: columns: Name | Email or mobile | Role | أضيف |
5. **Button**: «Remove access»
6. **Field or filter**: «مدير موزّع محاسب مشرف فرع موظف خبير فني مالك»
7. **Field or filter**: «مدير موزّع محاسب مشرف فرع موظف خبير فني مالك»
8. **Field or filter**: «مدير موزّع محاسب مشرف فرع موظف خبير فني مالك»
9. **Button**: «Create an invitation»
10. **Button**: «Cancel» — Closes the form without saving.

**Buttons and actions**

- «Add a user»
- «Remove access»
- «Create an invitation»
- «Cancel» — Closes the form without saving.

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Role | drop-down | Manager / Dispatcher / Accountant / Branch supervisor / Employee / Technical expert / Owner |
| Email | email |  |

**Table** (columns): Name · Email or mobile · Role · Added ·  — 8 rows in the demo data

**Table** (columns): Email · Role · Expires ·  — 1 rows in the demo data

#### W-021-t3 · Tab "Branches"

![W-021-t3 Tab "Branches"](../screenshots/annotated/web-ar/W-021-t3.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Branches" tab on screen [W-021](#w-021).

**Numbered elements**

1. **Screen title**: «Settings»
2. **Tabs**: «Company and billing | Activities | Users and permissions | Branches | Audit log | Subscription | My account»
3. **Button**: «Add a branch»

**Buttons and actions**

- «Add a branch»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Branch name | text |  |

**Empty state as shown**: «لا توجد فروع. الفروع اختيارية وتُستخدم لتقييد صلاحيات المشرفين.»

#### W-021-t4 · Tab "Audit log"

![W-021-t4 Tab "Audit log"](../screenshots/annotated/web-ar/W-021-t4.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Audit log" tab on screen [W-021](#w-021).

**Numbered elements**

1. **Screen title**: «Settings»
2. **Tabs**: «Company and billing | Activities | Users and permissions | Branches | Audit log | Subscription | My account»
3. **Field or filter**: «كل العمليات المهام الفواتير الدفعات المستخدمون الع»
4. **Button**: «Search»
5. **Table**: columns: Time | Operation | Item

**Buttons and actions**

- «Search»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| From | date |  |
| To | date |  |
| action | drop-down | All actions / Tasks / Invoices / Batches / Users / Contracts / Branches / Entities |

**Table** (columns): Time · Operation · Item — 15 rows in the demo data

#### W-021-t5 · Tab "Subscription"

![W-021-t5 Tab "Subscription"](../screenshots/annotated/web-ar/W-021-t5.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "Subscription" tab on screen [W-021](#w-021).

**Numbered elements**

1. **Screen title**: «Settings»
2. **Tabs**: «Company and billing | Activities | Users and permissions | Branches | Audit log | Subscription | My account»
3. **Number cards**: «المركبات 1 / بلا حد | السائقون 1 / بلا حد | المستخدمون 6 / بلا حد | المهام هذا الشهر 4 / بلا حد»
4. **Table**: columns: Plan | Monthly price | Vehicles | Drivers | Users | Tasks per month | Activities

**Table** (columns): Plan · Monthly price · Vehicles · Drivers · Users · Tasks per month · Activities — 4 rows in the demo data

**Number cards**: المركبات 1 / بلا حد · السائقون 1 / بلا حد · المستخدمون 6 / بلا حد · المهام هذا الشهر 4 / بلا حد

**Empty state as shown**: «لا تغييرات بعد»

#### W-021-t6 · Tab "My account"

![W-021-t6 Tab "My account"](../screenshots/annotated/web-ar/W-021-t6.png)

_The picture shows the Arabic interface; the English interface has the same layout mirrored. Labels below are the English ones the product shows._

**How to open**: Click the "My account" tab on screen [W-021](#w-021).

**Numbered elements**

1. **Screen title**: «Settings»
2. **Tabs**: «Company and billing | Activities | Users and permissions | Branches | Audit log | Subscription | My account»
3. **Field or filter**: «Current password»
4. **Field or filter**: «كلمة المرور الجديدة (8 أحرف على الأقل)»
5. **Button**: «Save» — Saves the changes.
6. **Field or filter**: «Current password»
7. **Button**: «Activate»
8. **Table**: columns: Device | Started | آخر نشاط |
9. **Button**: «Sign out»
10. **Button**: «تسجيل الخروج من كل الأجهزة الأخرى (3)»

**Buttons and actions**

- «Save» — Saves the changes.
- «Activate»
- «Sign out» — Ends the session and returns to sign-in.
- «تسجيل الخروج من كل الأجهزة الأخرى (3)»

**Fields and filters**

| Field | Type | Options |
|---|---|---|
| Current password | password |  |
| New password | password (required) |  |

**Table** (columns): Device · Started · Last activity ·  — 4 rows in the demo data

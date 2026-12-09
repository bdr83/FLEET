# 6. Tasks step by step

Every task here was actually carried out on the platform. The steps match the repository's automated browser tests (`apps/web/e2e` and `apps/driver/e2e`), which were run while preparing this guide, and the images were captured while they ran. The test name is given under each task for anyone who wants to re-check it.

**Images in this chapter show the Arabic UI**: the automated flows and the popups were captured in Arabic. The English names of the buttons are given in the steps, and the English version of each main screen is in chapter 3.

**General rules for all tasks**
- Forms close with ×, "Cancel" or the Esc key without saving.
- The browser blocks an empty required field before sending.
- Error messages appear in a red box inside the form, and what you typed is kept.
- Operational and financial records are never hard-deleted: undo means cancel, reverse or suspend, and the trace stays in the log.

## 6.1 First setup

### T-01 · Create the account and the company

| | |
|---|---|
| Goal | Start using the platform for a new company |
| Responsible | The business owner (becomes "owner") |
| Prerequisites | An email address |
| Start point | `https://app.q8hub.com/login` |

1. Press "New account" (S-003), type the name, email and a password of at least 8 characters, then "Create account".
2. On the company creation screen (S-009) type the "Company name" and pick at least one activity.
3. Press "Create company (free trial)".

![T-01 Company creation](../screenshots/flows/web/smoke/01-onboard.png)

**Result**: you enter the company dashboard and the trial plan starts (14 days). **Errors**: "Choose at least one activity"; an already registered email is refused. **Changes**: name and activities change from Settings. — Test: `smoke` step 2.

### T-02 · Add a vehicle

**Responsible**: owner or admin (`fleet:write`). **Start**: Fleet › Vehicles (W-005).

1. Press "Add vehicle".
2. Fill in type, plate and legal entity, plus odometer and profile data if available.
3. Press "Save".

![T-02 Add vehicle dialog](../screenshots/annotated/web-ar/W-005-m1.png)

**Result**: the vehicle appears in the list as "available" and can be picked when starting a shift. **Errors**: duplicate plate, or "Subscription plan limit reached for vehicles". **Edit/cancel**: from the vehicle row: edit data or change status to "retired" (no delete). — `smoke` step 6.

### T-03 · Add a driver and enable app sign-in

**Responsible**: owner or admin. **Start**: Fleet › Drivers (W-008).

1. Press "Add driver".
2. Type the name, pick the role type (driver, rider, technician…) and the phone.
3. Type the "Driver app sign-in email" and a password.
4. Press "Save", and send the driver the email, password and app link.

![T-03 Add driver dialog](../screenshots/annotated/web-ar/W-008-m1.png)

**Result**: the driver can sign in to the app right away (D-01). Add their documents (licence…) from their row so expiry alerts appear in W-009. **Errors**: email already used in the same company, or the plan limit. **Suspend**: setting the driver to suspended prevents assignment. — `smoke` step 7, `driver_web` step 2.

![T-03 Document alerts](../screenshots/flows/web/smoke/02a-documents.png)

### T-04 · Add a customer and a site

**Responsible**: owner, admin, accountant (`customers:write`). **Start**: Customers and finance › Customers (W-013).

1. "Add customer" → name, entity and contact → "Save".
2. Open the customer (W-014) → "Add site" → site name and Kuwaiti address (area, block, street, house) → "Save".

![T-04 Add customer](../screenshots/annotated/web-ar/W-013-m1.png)

![T-04 Add site](../screenshots/annotated/web-ar/W-014-m1.png)

— `smoke` step 9.

### T-05 · Price contract and activation

**Responsible**: owner, admin, accountant. **Start**: Contracts (W-015).

1. "New contract" → pick the customer → "Create draft".
2. On the contract page (W-016) pick the kind of work and type the price → "Add price". Repeat for each kind.
3. "Activate contract". The status becomes "active".
4. Try "Calculate" in the price calculator.

![T-05 Contract after activation](../screenshots/flows/web/smoke/02c-contract.png)

**Result**: the customer's new tasks are priced by the contract. **Limit**: after activation prices cannot change (frozen); for new prices create a new contract. — `smoke` step 10.

## 6.2 Daily operations

### T-06 · Create a task

**Responsible**: owner, admin, dispatcher, branch supervisor (`tasks:write`). **Start**: Operations › Tasks (W-002) → "New task", or from the dispatch board.

1. Pick the "Kind of work" (from the company's activities).
2. (Optional) "External order number" to prevent duplicates, and the customer.
3. Set "From" and "To" (the execution window).
4. Type the delivery address, receiver name and phone, and the COD amount and delivery fee if any.
5. "Save". The task page opens.

![T-06 New task dialog](../screenshots/annotated/web-ar/W-002-m1.png)

![T-06 Task after creation](../screenshots/flows/web/smoke/03-new-task.png)

**Result**: a "ready" (or "draft") task; for delivery a handover code and tracking link are created. **Errors**: a repeated external number returns the same task and does not create another; a "To" before "From" is refused. — `smoke` step 13.

### T-07 · Assign a task to a driver

**Responsible**: anyone with `tasks:assign`. **Start**: Dispatch board (W-001).

1. In the "Queue" pick the driver from the list next to the task.
2. Press "Assign".

![T-07 Assignment](../screenshots/flows/web/smoke/04-assign.png)

![T-07 Board after assignment](../screenshots/flows/web/smoke/05-board.png)

**Result**: the task leaves the queue and appears in the driver's "My tasks". **Errors**: "Conflict" if the driver or vehicle is booked, or the vehicle is out of service. **Undo**: from the task page, "Unassign" or "Reassign". — `smoke` step 14.

### T-08 · Run the task from the app (driver)

**Responsible**: the driver. **Prerequisites**: an app account and an assigned task.

1. Sign in to the app (D-01) and pick the company if asked.
2. "Start shift" → pick the vehicle → "Start" (D-05).
3. Open the task from "My tasks" → "Accept task".
4. Press the stages in order up to "Arrived at receiver" (D-10).
5. "Deliver" → confirm the cash if any → enter the receiver code or take a photo (D-11).
6. At the end of the day, "End shift".

**Result**: the task is "completed" with recorded proof, the amount is cash held by the driver, and the stages are in the log with times. **Errors**: wrong code (locks after 5 attempts); delivery impossible → "Could not complete" and pick the reason. — `driver_web` 9/9 ✅.

### T-09 · Review or cancel a completed task

**Responsible**: the office. **Start**: task page (W-003).

- **Review**: press "Review" on the completed task; it becomes "reviewed" and ready for invoicing.
- **Cancel**: "Cancel task" → pick the reason → confirm. The reason appears in the log.
- **Reopen**: for a reviewed task before it is invoiced.

![T-09 Reviewed task and its log](../screenshots/flows/web/smoke/06-task-reviewed.png)

— `smoke` steps 15 and 16.

## 6.3 Finance

### T-10 · Issue an invoice

**Responsible**: owner or accountant (`billing:write`). **Start**: Invoices (W-017).

1. "New invoice" → pick the customer → "Create draft". Their reviewed tasks are added automatically.
2. (Optional) add a manual line: description and unit price → "Add".
3. Check the total → "Issue invoice". It gets a number INV-year-number.
4. "Print" for paper or PDF from the browser.

![T-10 New invoice dialog](../screenshots/annotated/web-ar/W-017-m1.png)

![T-10 Issued invoice](../screenshots/flows/web/smoke/07-invoice.png)

**Undo**: cancelling an issued invoice reverses its ledger entry without deleting it; then issue a correct invoice. — `smoke` step 17.

### T-11 · Record a payment and an account statement

**Start**: Receivables and collection (W-019) → "Payments" tab.

1. "Record payment" → customer, amount, method and date → allocate to invoices → "Save".
2. "Account statement" tab → customer and period: the balance closes at zero when fully paid.

![T-11 Trial balance](../screenshots/flows/web/smoke/08-trial-balance.png)

**Undo**: "Reverse" a payment adds an opposite entry. — `smoke` steps 18 and 20.

### T-12 · Cash on delivery (COD) cycle

1. The driver delivers and confirms the cash (D-11) → it becomes cash held by the driver.
2. Office: Receivables › "Cash on delivery" → receive the cash from the driver.
3. "Merchant statements" → create a statement for the merchant and settle it.

**Limit**: the platform records the movement only and does not hold funds. — `smoke` step 19.

## 6.4 Fleet

### T-13 · Maintenance plan and work order

1. Maintenance (W-010) → "Preventive maintenance plans": vehicle, name, every how many days → "Add plan".
2. "Due" tab → "Open work order" → "Open".
3. In the work order (W-011): description, quantity and unit cost → "Add line".
4. "Done": the expense is recorded against the vehicle.

![T-13 Completed work order](../screenshots/flows/web/smoke/02d-work-order.png)

— `smoke` step 11.

### T-14 · Approve a driver claim or record an expense

Expenses (W-012) → "Record expense", or from claims awaiting approval "Approve" / "Reject". — `smoke` step 12.

## 6.5 Reports and settings

### T-15 · Report and CSV export

Reports (W-020) → pick the tab → "From", "To" and "Group by" → "Download CSV".

![T-15 Reports](../screenshots/flows/web/smoke/09-reports.png)

— `smoke` step 21.

### T-16 · Add a user with a role, or invite

**Responsible**: owner or admin (`members:write`). Settings › "Users and permissions" (W-021-t2).

- **Directly**: "Add user" → email, name, role (for a customer: pick the customer) and a temporary password → they must change it at first sign-in (S-017).
- **By invitation**: email and role → "Create invitation" → copy the link and send it (S-019).
- **Remove access**: "Remove access" on the user's row. "Cancel" withdraws an invitation that was not accepted.

![T-16 Users and permissions](../screenshots/annotated/web-ar/W-021-t2.png)

![T-16 Settings after adding a portal user](../screenshots/flows/web/smoke/10-settings.png)

**Limit**: only an owner can grant the "owner" role. — `smoke` step 22.

### T-17 · Enable an activity

Settings › "Activities" (W-021-t1) → pick the activity → "Save". Its screen appears in the menu. **Limit**: allowed activities depend on the plan. — `packs` ✅.

### T-18 · Turn on two-step verification

Settings › "My account" (W-021-t6) → "Enable" → scan the code with an authenticator app → enter the code → save the ten recovery codes. To turn it off: "Disable" with a valid code. (Not covered by an automated browser test in this round ⚠️; the API side has unit tests.)

## 6.6 Customer and employee

### T-19 · Order from the customer portal

1. The customer user signs in and sees "My orders" (S-015).
2. "New order" → details → send.
3. Follows status and driver; can "Cancel" an order that is not assigned.

![T-19 Portal](../screenshots/flows/web/smoke/11-portal.png)

— `smoke` step 23.

### T-20 · Vehicle request (employee) and approval

1. Employee: "Vehicle requests" → "Request a vehicle" → purpose, destination, time, with driver or self-drive → send.
2. The department manager approves from their page (or it is auto-approved by policy).
3. Office: Company fleet (W-034) → allocate a vehicle and driver → handover with odometer and fuel.
4. Return with odometer → the cost is charged to the department.

![T-20 Employee page](../screenshots/flows/web/internal/i-employee.png)

![T-20 Handover](../screenshots/flows/web/internal/i-handover.png)

![T-20 Department costs](../screenshots/flows/web/internal/i-costs.png)

— `internal` 10/10 ✅, `driver_internal` 5/5 ✅.

## 6.7 Main activity tasks

### T-21 · Delivery order with tracking and proof (delivery)

1. Delivery hub (W-030) or Tasks → delivery order with a Kuwaiti address: the receiver code is shown to the office.
2. Send the tracking link to the receiver (S-020).
3. "Auto-assign" to the nearest rider on shift, or assign by hand.
4. If the rider delivered with a photo instead of the code, it appears under "Exceptions" awaiting approval → accept the proof → review.
5. "Import orders" from a file: new rows are added, duplicates ignored, wrong rows listed with the reason.
6. "Driver earnings": commission settings and report.

![T-21 Order form](../screenshots/flows/web/delivery/d01-order-form.png)

![T-21 Tracking page while on the way](../screenshots/flows/web/delivery/d02-track-on-the-way.png)

![T-21 Exceptions](../screenshots/flows/web/delivery/d03-exceptions.png)

![T-21 Import](../screenshots/flows/web/delivery/d05-import.png)

— `delivery` 11/11 ✅.

### T-22 · Concrete pour order

1. Pour schedule (W-032) → "New pour order": quantity, mix, site, time, pour rate, pump.
2. The order is split into loads (for example 22 m³ = 9 + 9 + 4) with a continuous-pour plan.
3. Assign each load to a mixer on shift.
4. Follow the pour timeline and exceptions (concrete age, waiting).
5. The driver fills the ticket (D-21) → approve the review.
6. Changing the quantity during the pour adds a load; "Hold dispatch" if the site is not ready.

![T-22 Order form](../screenshots/flows/web/concrete/c01-pour-form.png)

![T-22 Pour schedule](../screenshots/flows/web/concrete/c03-schedule.png)

![T-22 Ticket](../screenshots/flows/web/concrete/c05-ticket.png)

— `concrete` 9/9 ✅, `driver_concrete` 6/6 ✅.

### T-23 · Driver supply order

1. Assignment board (W-033) → "New supply order": customer, headcount, period, work days, hours, site, billing.
2. Candidates: an ineligible one (missing or expired document) is disabled, one expiring within the period is flagged → "Assign" creates the daily shifts.
3. Coverage and attendance from the app (D-22), and a replacement for absence.
4. "Timesheet" (rounded to a quarter hour) → the customer approves or disputes in the portal → resolve the dispute → approval → invoice.

![T-23 Supply order](../screenshots/flows/web/staffing/s-new.png)

![T-23 Coverage](../screenshots/flows/web/staffing/s-board.png)

![T-23 Timesheet](../screenshots/flows/web/staffing/s-timesheet.png)

![T-23 Customer portal](../screenshots/flows/web/staffing/s-portal.png)

— `staffing` 12/12 ✅ (runs after 08:20 Kuwait time), `driver_staffing` 5/5 ✅.

### T-24 · Daily distribution route

1. Daily distribution (W-036) → "Items": code, unit and price.
2. "New route": vehicle, driver, day and ordered stops (branch or customer, items, cash or on account) → loading list.
3. Driver: check the load with odometer, depart, each stop with delivered, returned and cash, return (D-25).
4. Office: reconcile items and settle cash (a note is required for any difference), exceptions and report.

![T-24 Route planning](../screenshots/flows/web/distribution/d-plan.png)

![T-24 Route details and settlement](../screenshots/flows/web/distribution/d-route.png)

— `distribution` 6/6 ✅, `driver_distribution` 5/5 ✅.

### T-25 · Other activity tasks

Each activity has an automated browser test that passed in this round, and its images are in the screenshot library:

| Activity | Test | Steps | Images |
|---|---|---|---|
| Road freight | `freight` | 5/5 ✅ | `screenshots/flows/web/freight/` |
| Cold chain | `coldchain` | 6/6 ✅ | `screenshots/flows/web/coldchain/` |
| Courier | `courier` | 7/7 ✅ | `screenshots/flows/web/courier/` |
| Warehousing | `warehouse` | 6/6 ✅ | `screenshots/flows/web/warehouse/` |
| Store orders | `ecommerce` | 6/6 ✅ | `screenshots/flows/web/ecommerce/` |
| School transport | `school` | 6/6 ✅ | `screenshots/flows/web/school/` |
| Taxi | `taxi` | 6/6 ✅ | `screenshots/flows/web/taxi/` |
| Tours | `tour` | 6/6 ✅ | `screenshots/flows/web/tour/` |
| Oil and gas | `oilgas` | 6/6 ✅ | `screenshots/flows/web/oilgas/` |
| Staff transport | `shuttle` | 6/6 ✅ | `screenshots/flows/web/shuttle/` |
| Equipment | `equipment` | 5/5 ✅ | `screenshots/flows/web/equipment/` |
| Cranes | `cranes` | 6/6 ✅ | `screenshots/flows/web/cranes/` |
| Waste | `waste` | 6/6 ✅ | `screenshots/flows/web/waste/` |
| Utilities | `utilities` | 5/5 ✅ | `screenshots/flows/web/utilities/` |
| Security | `security` | 7/7 ✅ | `screenshots/flows/web/security/` |
| Pest control | `pest` | 6/6 ✅ | `screenshots/flows/web/pest/` |
| Landscaping | `landscape` | 6/6 ✅ | `screenshots/flows/web/landscape/` |
| Car rental | `rental` | 6/6 ✅ | `screenshots/flows/web/rental/` |
| Technical service | `service` | 6/6 ✅ | `screenshots/flows/web/service/` |
| Moving | `moving` | 7/7 ✅ | `screenshots/flows/web/moving/` |
| Containers | `containers` | 6/6 ✅ | `screenshots/flows/web/containers/` |
| Tankers | `tankers` | 7/7 ✅ | `screenshots/flows/web/tankers/` |
| Batch 10 screens (merchant settlements, keys, batches and expiry) | `batch10` | 13/13 ✅ | `screenshots/flows/web/batch10/` |

### T-26 · Manage a company subscription (platform admin)

1. Platform panel (S-010) → Companies.
2. "Create plan" with its limits.
3. Pick a company → "Change subscription" → plan and reason.
4. "Record payment" → the company is active until the date.
5. When the period ends, the grace period starts and the company sees a banner; after it, suspension blocks sign-in and the data is kept.

![T-26 Plan limit](../screenshots/flows/web/platform/b12-limit.png)

![T-26 Grace period banner](../screenshots/flows/web/platform/b12-grace.png)

— `platform` 9 steps ✅, step 10 (background jobs table) ⚠️ not verified in this environment.

# 9. Operational scenarios

Complete scenarios that involve more than one user. Each step is documented as a task in chapter 6 and verified by a passing automated test unless stated otherwise.

## 9.1 Delivery company: a full day (sector 1)

| Step | Who | What happens | Resulting data and notifications |
|---|---|---|---|
| 1 | Store (customer) | Sends orders from the portal, a file, or an API key (store orders) | "Ready" tasks with an external number that prevents duplicates |
| 2 | Dispatcher | Checks the dispatch board, assigns by hand or with auto-assign to the nearest rider | Task "assigned", tracking link and code for the receiver |
| 3 | Rider | Starts the shift, accepts, picks up from the store, departs | Periodic locations on the map, timed stages |
| 4 | Receiver | Opens the tracking link: status, rider name and location, and the receiver code | — (no SMS is sent automatically: no provider ⛔) |
| 5 | Rider | Collects the cash and enters the code; or takes a photo if the code is not possible | Recorded delivery, cash held by the rider |
| 6 | Dispatcher | Handles "Exceptions": photo proof awaiting approval, delay, failure | Proof accepted, task reviewed |
| 7 | Accountant | Receives cash from the rider, creates and settles the merchant statement, issues the delivery fee invoice | Ledger entries, account statement |
| 8 | Owner | Checks reports and rider earnings (commissions) | CSV |

**If delivery fails**: the rider picks "Could not complete" with a specific reason, then records the return to sender; the task is "failed" and appears under exceptions.

## 9.2 Concrete plant: continuous pour (sector 20)

1. Sales creates a customer with a per-cubic-metre contract.
2. The dispatcher creates a 22 m³ "pour order" → split 9 + 9 + 4 with a continuous-pour plan.
3. Loads are assigned to mixers on shift; the pour schedule shows them on a timeline.
4. Driver: accept, load (starts the concrete age timer), depart, arrive, start and end pour, ticket signed by the site engineer.
5. The office sees exceptions (concrete age, waiting beyond the free time) and changes the quantity or holds dispatch if the site is not ready.
6. Approved ticket → per-cubic-metre invoice, and a waiting report per customer.

## 9.3 Driver-supply company (sector 14)

1. A customer asks for a driver for two weeks; the office creates the supply order.
2. It picks an eligible driver (documents valid) → one shift is created per day.
3. The driver checks in from the app at the site (location and distance from the site are sent) and checks out.
4. Absence → a replacement for a specific day.
5. The timesheet is sent to the portal → the customer approves or disputes → the office resolves the dispute → hourly invoice.

## 9.4 Organization with an internal fleet (sector 21)

1. An employee requests a car for a trip from their page.
2. Their department manager approves (or short trips are auto-approved, depending on settings).
3. The fleet office allocates a car and a driver and hands over the key with odometer and fuel.
4. Return with odometer → the car is available; the cost (km × rate + fuel + driver hours) is charged to the department in the monthly statement.
5. When a traffic fine arrives: "Who was driving?" by date and vehicle.

## 9.5 Factory: daily distribution (sector 29)

1. The office prepares the item catalogue, the day's route with stops, and the loading list.
2. The driver checks the load with odometer, departs, delivers at each stop (with returns and cash or on-account collection), and comes back.
3. The office reconciles items (what returns to the warehouse) and settles the cash, with a required note for any difference.

## 9.6 Vehicle maintenance after a defect

1. The driver or the office records a critical defect → the vehicle goes "out of service" automatically and cannot be assigned (`vehicle_has_critical_defect`).
2. The office opens a work order with lines and costs, completes it, and closes the defect → the vehicle returns to service.
3. The cost appears in expenses and the operating cost report.

## 9.7 A company's subscription on the platform

1. A new company starts a 14-day trial.
2. A week before the end, a banner appears: "The trial period ends on …".
3. The platform admin records the manual payment and picks the plan → "active".
4. If unpaid: grace period with a banner for all users, then sign-in is blocked. The data stays, and the admin can reactivate.

## 9.8 What each scenario produces

| Output | Where it appears |
|---|---|
| Status history of each task with time and user | Task page (W-003) |
| Audit log of every administrative change | Settings › Audit log |
| Locations (90 days) | Live map, shift route |
| Financial entries (append-only) | Receivables › Trial balance |
| Reports | Reports, and the "Report" tab in each activity |
| Notifications | Inside the platform only (banners, exceptions, vehicle alerts). **No SMS or mobile push notifications** yet, and email is sent only when outgoing email is configured (not configured on the pilot site) ⛔ |

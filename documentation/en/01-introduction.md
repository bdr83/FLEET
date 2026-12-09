# 1. Introducing the platform

## 1.1 Name and identity

| Item | Value |
|---|---|
| Brand name | **Q8HUB**, a fleet and field-operations management platform |
| Name inside the UI | "Fleet management" (إدارة الأساطيل) in the office dashboard, "Driver app" on mobile |
| Pilot site | Office dashboard `https://app.q8hub.com`, API `https://api.q8hub.com` |
| Mobile app | iPhone through TestFlight as "Q8Hub Driver"; Android as an APK built by GitHub Actions |
| Languages | Arabic (right to left, default) and English (left to right) |
| Appearance | Light and dark, following the device setting (dashboard and app) |
| First market | Kuwait, then the GCC. Default currency is the Kuwaiti dinar (KWD) with three decimals; Kuwait time zone |
| Documented version | 0.1.0, code from branch `main` at `34388ad` |

## 1.2 Idea and goals

The platform is one cloud system shared by many companies (multi-tenant SaaS). Each company sees only its own data. It puts in one place what a transport or field-service company needs every day: take the order, assign it to a driver and a vehicle, follow execution from the phone, prove delivery, then invoice, collect and report.

Goals:

1. Fewer calls and less paper between office and driver: every task and stage is recorded from the app with time and location.
2. Prevent costly mistakes: a vehicle or driver is never booked twice at the same time, and a vehicle with a critical defect or a driver with an expired document cannot be assigned where the rule applies.
3. Link operations to money: a reviewed task becomes an invoice line, and cash on delivery (COD) is tracked from driver to office to merchant.
4. Serve different activities on one core: 27 activities (sectors), each with its own screen and rules.

## 1.3 Problems it solves

| Problem | How the platform handles it |
|---|---|
| Drivers learn their jobs only by phone or WhatsApp | A "My tasks" list in the app, with clear stages per kind of work |
| Nobody knows where drivers are | Location is sent during the shift only and shown on the live map |
| Disputes about delivery or amounts | A 4-digit receiver code, or a photo approved by the office, and a signature in some activities |
| Collected cash goes missing | A cash balance per driver, handover to the office, merchant statement, and an append-only ledger |
| Double bookings | Vehicle and driver conflicts are checked inside the database itself |
| Expired documents | Expiry alerts, and assignment blocked in activities that require the document |
| No network in the field | The app stores actions on the device and sends them in order when the connection returns |

## 1.4 Target groups

- **Delivery, courier and e-commerce companies** (riders, COD, tracking for the receiver).
- **Transport and fleet companies**: road freight, cold chain, containers, tankers, moving, heavy equipment, cranes, car rental, taxi and limousine, tour buses, staff and school transport.
- **Field-service companies**: technical service, utilities, security patrols, pest control, landscaping, waste collection.
- **Factories and distributors** (daily route distribution and cash settlement) and **ready-mix concrete plants**.
- **Driver-supply companies** and **organizations with an internal fleet** for their staff.

## 1.5 System components

| Component | Users | Description |
|---|---|---|
| **Office dashboard (web)** | Owner, admin, dispatcher, accountant, branch supervisor, technical expert | All management: tasks, fleet, customers, finance, reports, settings, and one screen per enabled activity |
| **Driver app (Flutter)** | Driver, rider, technician, crew lead, attendant | Shift, my tasks, stages per kind of work, proof of delivery, offline work |
| **Customer portal** (inside the web) | Customer user | Their own orders, new order, approval of supplied hours |
| **Vehicle requests page** (inside the web) | Employee | Request a vehicle from the company fleet and follow it |
| **Public tracking page** | Receiver (no account) | Order status, receiver code, rider's first name and location |
| **Platform panel** | Platform admin (the owner of the platform) | Companies, plans and limits, manual payments, suspension, system status |
| **API (NestJS) and database (PostgreSQL + PostGIS)** | — | `/v1` endpoints, tenant isolation with RLS policies, append-only ledger and audit log |

## 1.6 How the apps and panels relate

```mermaid
flowchart LR
  subgraph Office[Office dashboard - web]
    D[Dispatcher / admin]
    A[Accountant]
  end
  subgraph Mobile[Driver app]
    DR[Driver / technician]
  end
  C[Customer portal]
  E[Employee page]
  R[Receiver - tracking page]
  P[Platform panel]
  API[(API + database)]
  D -- tasks and assignment --> API
  A -- invoices and payments --> API
  DR -- stages, proof, location --> API
  API -- my tasks --> DR
  C -- orders --> API
  E -- vehicle request --> API
  API -- status and code --> R
  P -- plans and subscriptions --> API
```

## 1.7 End-to-end flow

1. **Sign-up**: the owner creates an account with email and password, then the company, and picks its activities. The company starts on a 14-day "trial" plan.
2. **Setup**: add vehicles and drivers (with email and password for the app), customers and contracts, and users with their roles.
3. **Order**: the office creates the task (or it comes from import, a store API key, or the customer portal).
4. **Assignment**: from the dispatch board, the task page, or automatically to the nearest rider (delivery). Driver and vehicle are booked.
5. **Execution**: the driver starts the shift, accepts the task and goes through its stages in the app; location reaches the map.
6. **Proof**: receiver code, or photo approved by the office, or signed ticket, depending on the activity.
7. **Review**: the office reviews the completed task, which becomes "reviewed".
8. **Invoicing and collection**: invoice from reviewed tasks, record payments, COD settlement, account statement.
9. **Analysis**: reports and CSV export, and an audit log for every change.

## 1.8 How to read this guide

- **Reference IDs**: `W-` for web screens, `S-` for sign-in, roles and public pages, `D-` for the driver app, `T-` for step-by-step tasks. A tab gets the suffix `-t1`, a popup `-m1`.
- **Images**: every image is a real screenshot of the platform running in a local environment with the demo companies' data (their names start with "عرض:", meaning "Demo:"). No generated images or mock-ups. Personal data in images is fictitious and passwords are hidden.
- **English screenshots**: the English UI is produced by a translation dictionary over the Arabic UI. Data that users typed in Arabic (company, customer and address names) stays in Arabic.
- **Numbered red circles**: point to the elements explained under the image with the same numbers.
- **Status symbols**: ✅ verified (real screenshot and a passing test), ⚠️ not visually verified or partial, ❌ failed in testing, ⛔ blocked by an external dependency (such as the SMS provider).
- **Separating what works**: what is confirmed is documented in chapters 2 to 6; what is incomplete or unverified is gathered in chapter 11 and in the [incomplete features report](../INCOMPLETE_FEATURES_REPORT.md).

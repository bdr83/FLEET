# 7. Diagrams and user journeys

The diagrams are written in Mermaid inside this file (GitHub renders them directly) and converted to SVG in `documentation/diagrams/` when the guide is built. All of them are taken from the actual code (the side menu, task states, API endpoints).

## 7.1 Application sitemap

```mermaid
flowchart TB
  L[Sign in /login] --> PC[Company picker]
  L --> ON[Create company]
  L --> RS[Password recovery]
  PC --> APP[Office dashboard]
  ON --> APP
  APP --> OPS[Operations]
  APP --> FL[Fleet]
  APP --> FIN[Customers and finance]
  APP --> AN[Analysis and setup]
  APP --> PL[Platform: platform panel]
  OPS --> O1[Dispatch board /]
  OPS --> O2[Tasks /tasks → /tasks/id]
  OPS --> O3[Enabled activity screens: 27 activities]
  OPS --> O4[Vehicle requests /requests]
  OPS --> O5[Live map /map]
  FL --> F1[Vehicles] & F2[Tracking devices] & F3[Vehicle alerts] & F4[Drivers] & F5[Documents] & F6[Maintenance → work order] & F7[Expenses]
  FIN --> C1[Customers → customer file] & C2[Contracts → contract] & C3[Invoices → invoice] & C4[Receivables and collection]
  AN --> A1[Reports] & A2[Settings: billing, activities, users, branches, audit, subscription, my account]
  PUB[Public pages] --> T1[Order tracking /track/token] & T2[Accept invitation /invite] & T3[New password /login/reset]
  PORT[Customer portal /portal]
```

## 7.2 Navigation flow by role

```mermaid
flowchart LR
  LOGIN[Sign in] --> R{Role}
  R -->|Owner / admin / accountant| FULL[Full menu]
  R -->|Dispatcher| DISP[Operations + fleet + customers + contracts + reports]
  R -->|Branch supervisor| SUP[Operations + fleet + customers + settings, within their branches]
  R -->|Technical expert| EXP[Dispatch board + tasks + activity + settings]
  R -->|Customer| PORTAL[My orders only]
  R -->|Employee| REQ[Vehicle requests only]
  R -->|Driver| APPMSG[Message: use the driver app]
  R -->|Temporary password| CHG[My account: forced change]
  FULL --> PLAT{Platform admin?}
  PLAT -->|Yes| PL[Platform panel]
```

## 7.3 User journey: a dispatcher's day

```mermaid
journey
  title A dispatcher's day
  section Morning
    Sign in and dispatch board: 4: Dispatcher
    Check expired documents: 3: Dispatcher
  section Dispatch
    Create or import tasks: 4: Dispatcher
    Quick assignment: 5: Dispatcher
    Watch the live map: 4: Dispatcher
  section Exceptions
    Handle delays and photo proof: 3: Dispatcher
  section End of day
    Review completed tasks: 4: Dispatcher
    Receive cash from drivers: 3: Dispatcher, Accountant
```

## 7.4 User flow: from order to collection

```mermaid
sequenceDiagram
  autonumber
  participant O as Office (web)
  participant S as Server
  participant D as Driver app
  participant R as Receiver
  participant A as Accountant
  O->>S: New task (address, receiver, COD)
  S-->>R: Tracking link + 4-digit code
  O->>S: Assign to driver and vehicle (conflict check)
  S-->>D: Appears in "My tasks"
  D->>S: Start shift + periodic locations
  D->>S: Accept, pick up, on the way, arrived
  S-->>R: Status, rider name and location
  R->>D: Gives the code
  D->>S: Deliver with code + cash received
  O->>S: Review the task
  A->>S: Invoice from reviewed tasks, issue
  A->>S: Payment / COD settlement
```

## 7.5 Task state cycle (business workflow)

```mermaid
stateDiagram-v2
  [*] --> draft: create as draft
  [*] --> ready: create
  draft --> ready: publish
  ready --> assigned: assign
  assigned --> ready: unassign
  assigned --> accepted: driver accepts
  accepted --> in_progress: first stage
  in_progress --> completed: deliver / finish
  in_progress --> failed: could not complete
  completed --> reviewed: office review
  reviewed --> completed: reopen
  reviewed --> invoiced: invoice issued
  ready --> canceled: cancel with reason
  assigned --> canceled: cancel with reason
  invoiced --> [*]
  canceled --> [*]
  failed --> [*]
```

State names in the English UI: draft, ready, assigned, accepted, in progress, completed, reviewed, invoiced, failed, cancelled.

## 7.6 Internal fleet vehicle request

```mermaid
flowchart LR
  E[Employee: request vehicle] --> P{Approval policy}
  P -->|Automatic| AL
  P -->|Department manager| M[Approve / reject]
  M -->|Approve| AL[Office: allocate vehicle and driver]
  M -->|Reject| X[Rejected]
  AL --> H[Handover with odometer and fuel]
  H --> RET[Return with odometer]
  RET --> CC[Charge cost to department]
```

## 7.7 Subscription cycle (platform admin)

```mermaid
stateDiagram-v2
  [*] --> trial: new company (14 days)
  trial --> active: manual payment
  trial --> past_due: trial ended
  active --> past_due: paid period ended
  past_due --> active: payment
  past_due --> suspended: grace period ended
  suspended --> active: admin decision + payment
  note right of suspended: sign-in blocked, data kept
```

## 7.8 Screen interaction map

```mermaid
flowchart TB
  W001[W-001 Dispatch board] -->|open task| W003[W-003 Task details]
  W002[W-002 Tasks] -->|new task| W002m[W-002-m1 Task dialog] --> W003
  W003 -->|customer| W014[W-014 Customer file]
  W013[W-013 Customers] --> W014 -->|contract| W016[W-016 Contract]
  W015[W-015 Contracts] --> W016
  W003 -->|after review| W017[W-017 Invoices] --> W018[W-018 Invoice] --> W019[W-019 Receivables]
  W005[W-005 Vehicles] --> W006[W-006 Devices] --> W004[W-004 Map]
  W006 --> W007[W-007 Alerts]
  W005 --> W010[W-010 Maintenance] --> W011[W-011 Work order] --> W012[W-012 Expenses]
  W008[W-008 Drivers] --> W009[W-009 Documents]
  W021[W-021 Settings] -->|activities| SEC[W-030..W-057 activity screens]
```

## 7.9 System interaction

```mermaid
flowchart LR
  subgraph Clients
    WEB[Office dashboard Next.js]
    DRV[Flutter app iOS/Android]
    PUB[Public tracking page]
  end
  BFF[Next.js BFF: httpOnly cookies + CSRF]
  API[NestJS API /v1]
  DB[(PostgreSQL + PostGIS, RLS isolation per company)]
  GW[Teltonika TCP gateway - off by default]
  DEV[GPS devices]
  SMS[SMS provider - not contracted]
  SMTP[Outgoing email - not configured in production]
  WEB --> BFF --> API
  PUB --> BFF
  DRV -->|Bearer token + offline queue| API
  DEV -.-> GW -.-> API
  DEV -.->|HTTP X-Device-Key| API
  API --> DB
  API -.-> SMS
  API -.-> SMTP
```

Dashed lines = an integration that exists in the code but is not enabled or not verified in production.

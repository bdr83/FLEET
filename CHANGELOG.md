# Changelog

## Unreleased — batch 13 (operations: backups, restore drill, monitoring, staging)
- Backups: optional AES-256 encryption (`BACKUP_PASSPHRASE_FILE`), a `.sha256` per backup, a refusal to keep an empty or broken dump, and an optional offsite copy to S3-compatible storage (`BACKUP_S3_URI`). Unencrypted backups are never uploaded. `restore.sh` checks the key before it deletes anything.
- Restore drill: `db/restore-check.sh` restores a dump into an empty database and checks the checksum, decryption, migrations, core tables, RLS, ledger balance and PostGIS. `deploy/restore-drill.sh` and the manual `restore-drill` workflow run it on the server in a throwaway container with no network. CI now runs it on every PR with an encrypted dump of the test database.
- Monitoring: `X-Request-Id` on every answer, `/health` carries the version, `/health/ready` answers 503 without the database, and `/v1/metrics` (Prometheus, behind `METRICS_TOKEN`) exposes requests, latency per route pattern, server errors, background job runs, the DB pool and memory. Server errors are logged as JSON lines and sent to Sentry or GlitchTip when `SENTRY_DSN` is set, with phone numbers and emails removed.
- Platform panel: a "System health" tab.
- Staging: `deploy-runner` takes `target: staging`, which is a separate compose project (containers, network, database, secrets), with ports 3200/3201, its own nginx blocks and certificate, and no production SMS secrets. It needs `STAGING_ENV` and two DNS records.
- Fixed: running `remote.sh` for a second environment no longer removes the other environment's backup cron line.

## Unreleased — batch 12 (SaaS: plans, limits, grace periods, platform owner panel)
- Database (`0055_platform_plans.sql`): plans with limits on vehicles, drivers, staff users, tasks per month and allowed packs; one subscription per company with trial, paid-until and grace dates; platform administrators; a platform event log. Limits are checked by triggers on insert, so every route (sector screens, imports, background jobs) is held to them.
- A company's status (trial, active, past_due, suspended) and its subscription can only change through the platform owner's panel or the hourly clock, never from the company's own requests.
- Companies that existed before this batch move to a hidden "pilot" plan with no limits and no dates, so nothing changes for them after deploy. New companies start a 14-day trial, then a 7-day grace period, then sign-in stops. No data is ever deleted.
- API: `GET /v1/subscription` for the company; `/v1/platform/*` for platform administrators (companies with usage, change plan, status and dates, record a manual payment, plans, events, run the clock now). Hitting a limit answers 402 `plan_limit_reached` with the limit's name.
- Web: a "Subscription" tab in Settings, a banner in the grace period and in the last week of a trial, and a "Platform panel" page for platform administrators.
- A platform administrator is added only from the database: `db/platform-admin.sql`. `PLATFORM_REQUIRE_MFA=1` makes two-step sign-in mandatory for them.
- Blocked: online payment of subscriptions (no payment gateway); payments are recorded by hand.

## Unreleased — batch 11 (English interface)
- Web: an English / العربية switch in the header and on the login page. English pages are left to right. The choice is kept in the `fp_lang` cookie, so the server renders `<html lang dir>` correctly from the first byte.
- Arabic stays the source text. English comes from one dictionary keyed by the Arabic (`apps/web/lib/i18n/en.json`, about 4,100 entries). `components/translator.tsx` applies it to text and placeholder, title and aria-label attributes as React renders. Form values, and anything marked `translate="no"`, are never translated, so data people typed stays as typed.
- Driver app: a language switch on the login screen and in the menu, kept on the device. `lib/ui/material.dart` supplies a `Text` and an `InputDecoration` that translate at build time, so the existing literals (const ones included) are unchanged. The dictionary in `lib/core/i18n_en.dart` is shared with the web.
- No API or database changes.

## Unreleased — batch 10b (web screens for batch 10)
- Receivables: "merchant statements" tab (list, new statement with a live preview, confirm, record transfer, void a draft). Portal: the merchant's confirmed statements.
- In-house fleet: keys tab (register, issue for a trip or a named person, return, lost, found, retire, log), monthly charge-back tab (compute, approve and lock, budget and variance), monthly budget per department, overdue keys in the exceptions.
- Distribution: batches and expiry tab (add, days left, trace, recall), batch tracking and minimum shelf life on products, batch choice when planning a route (only batches with enough shelf life), recalled goods on routes and expiring batches in the exceptions.
- Driver supply: shift horizon tab.
- Ready-mix concrete: approval status of the constants, proposals list, propose with a reason, approve or reject (expert), withdraw. Direct saving is hidden once the constants are approved.
- No API or database changes.

## Unreleased — batch 10 (the five launch sectors)
- Sector 1, delivery: merchant COD settlement statements. A draft lists the merchant's COD collections for a period (each collection on one statement only), offsets their open invoices (delivery fees stay on invoices, so nothing is charged twice), is numbered MS-YYYY-##### on confirmation, and records the bank transfer of the net. Merchants see confirmed statements in the portal.
- Sector 21, in-house fleet: key cabinet (key sets per vehicle, issue for a trip or to a named person, automatic return with the vehicle, lost, found, retired, full log, overdue keys in the exceptions) and a monthly charge-back statement per department with an optional budget, locked once approved.
- Sector 29, own-fleet distribution: batches with expiry dates, products that require a batch and a minimum shelf life, expired or recalled or short-dated goods refused at planning, recall that cannot be undone, trace of where a batch went, expiring batches and recalled goods still on routes in the exceptions.
- Sector 14, driver supply: a background job rolls the 93-day shift horizon forward for long placements every 6 hours; a day never gets a second shift; horizon view per placement.
- Sector 20, ready-mix concrete: approval mechanism for the operating constants (proposal with reason, approval by a different person with the new `expert` role under the expert's name; approved constants change only through a new approved proposal). No new values were set.
- Migrations `0051`–`0054` (new tables, columns, functions, triggers and one role only).
- Change in behaviour: a distribution route now refuses items whose expiry date is before the route date.

## Unreleased — batch 9 (inspections and corrective maintenance)
- Digital inspections (pre-trip, post-trip, periodic) with a built-in checklist or company checklists per vehicle type; from the driver app (signed, confirmed, resend-safe) or the office; supervisor review once; records are never edited.
- Every failed item becomes a defect. An open critical defect takes the vehicle off the road in the database, and nothing can put it back until the defect is closed, so every sector's dispatch refuses it.
- Corrective workflow: report, assess, approve (opens a corrective work order), repair, quality check, back in service; non-critical defects can be deferred; lowering or dismissing a critical defect is for administrators, with a reason.
- Optional company rule: no shift with a vehicle without a recent pre-trip inspection.
- Screens: defects and repairs, inspections, the pre-trip rule; open defects and last inspection on the vehicle profile; pre-trip inspection screen in the driver app.
- Migration `0050_inspections_defects` (new tables, functions and triggers only).

## Unreleased — batch 8 (vehicle digital profile)
- Vehicle details: chassis number, colour, fuel type, ownership type, department, payload, engine hours, refrigerated, default driver.
- Lifecycle: purchase, warranty (date or km), depreciation (straight line or declining balance), replacement plan, disposal with gain or loss; disposal retires the vehicle.
- Contracts per vehicle: financing, lease, rental, insurance, with an installment schedule and payments that cannot be recorded twice; contracts ending soon or with overdue installments.
- Vehicle window with tabs: overview, details, tracking and trips, documents, ownership and finance, activity. Amounts only for roles with billing:read.
- Migration `0049_vehicle_profile` (new columns with defaults and new tables only).

## Unreleased — batch 7 (trips, geofences, alerts)
- Trips and stops per vehicle and day from the tracker (ignition or movement, GPS jumps ignored, idling).
- Geofences: circles and polygons, enter and exit detection.
- Alert rules: overspeed (optionally inside a zone), zone enter/exit, low voltage, unplug, after-hours use (Kuwait time), device offline; cooldown per vehicle, no duplicates on resend; acknowledgement with a note.
- Screens: vehicle alerts with rules and zones; today's trips on the vehicle.
- Migration `0048_geofences_alerts` (new tables only). Telematics tables refuse DELETE from the application.

## Unreleased — batch 6 (Teltonika gateway)
- Teltonika Codec 8 / 8E decoder checked against the packets published by Teltonika (CRC-16, partial and back-to-back packets, IO mapping to the common telemetry model).
- TCP gateway as its own process (`node dist/gateway.js`): IMEI handshake against registered Teltonika devices, acknowledgement only after the points are committed, resend-safe.
- Compose service `gateway` behind the `telematics` profile (off by default); device simulator `scripts/teltonika-sim.js`.

## Unreleased — batch 5 (telematics 1)
- Tracking devices and SIMs: register by IMEI (checked), install on a vehicle and remove with full history, one primary tracker per vehicle plus secondary devices, faulty and retired states, per-device ingestion key shown once and rotatable.
- Vendor-neutral telemetry (position, speed, ignition, odometer, engine hours, voltages, fuel, two temperatures, raw values) in daily partitions kept 90 days.
- `POST /v1/telematics/ingest` with `X-Device-Key`: idempotent, tolerant of buffered and out-of-order points, rejects bad coordinates per point.
- Vehicles with a tracker appear on the live map whether or not a driver is on shift; 24-hour route per vehicle; tracker panel on the vehicle.
- Migration `0047_telematics` (new tables and functions only).

## Unreleased — batch 4 (ready packs by default)
- A new company created without a pack list gets the five launch packs only (delivery, staffing, concrete, in-house fleet, distribution) instead of all 27. Existing companies keep their packs.
- Every pack carries a readiness stage (`launch`, `pilot`, `restricted`) in `GET /v1/packs`; onboarding and settings group packs by stage and label pilot packs «تجريبي» and safety-sensitive ones «يحتاج اعتماد».
- Settings tabs scroll sideways on phones instead of widening the page; `/settings?tab=<name>` opens that tab.

## Unreleased — security batch C (enterprise identity)
- Two-step sign-in with an authenticator app (TOTP, RFC 6238) and 10 one-time recovery codes; secrets encrypted at rest (AES-256-GCM), codes cannot be replayed, wrong codes count toward the account lock. Applies to email, phone and password-reset sign-in in the dashboard and the driver app.
- Invitation links: single use, 7 days by default, revocable, scoped to the company; an existing account must prove its password, a new one sets its own. Sent by email only when SMTP is configured; otherwise the link is shown once to the admin.
- A first password set by an admin must be changed at first sign-in; every other route answers 403 `password_change_required` until then.
- Migration `0046_mfa_invitations` (new columns and tables only).

## Unreleased — security batch B (branch scope)
- Branch scope enforced by PostgreSQL row-level security on every table with `branch_id` (tasks, vehicles, workers, rental agreements); every screen, including sector screens, inherits it. Migration `0045_branch_scope`.

## Unreleased — Phase 0 audit + security batch A
- Audit docs in `docs/audit/` (system audit, feature matrix with sector readiness, architecture, roadmap, acceptance criteria, progress log).
- Rate limits per client IP and per account on login, register, OTP, password reset, refresh and company token (429 + Retry-After, tunable with `RATE_LIMIT_<RULE>`).
- Real client IP behind q8-nginx and the dashboard BFF (`trust proxy` for private hops; the BFF forwards X-Forwarded-For and User-Agent).
- Device and session management: list devices, sign out one device or all others; signed-out devices are refused on their next request.
- Changing a password signs out other devices in every company; a reset signs out all of them; a reused refresh token signs the user out at once.
- Audit log without the 200-row ceiling: cursor pages and filters (kind, item, actor, period) in the API and the settings screen.
- Security headers on every API answer; `x-powered-by` removed.
- Migration `0044_session_security` (new columns and indexes only).

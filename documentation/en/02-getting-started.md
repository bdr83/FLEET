# 2. Getting started: sign-in, accounts and public pages

This chapter documents the screens before the office dashboard: sign-in, new account, password recovery, company picker, company creation, invitations, what each role sees when signing in, and the public pages that need no account.

## 2.1 Sign-in screens

### S-001 · Sign in

![S-001 Sign-in screen](../screenshots/special-en/S-001.png)

| | |
|---|---|
| Purpose | Any user signs in to the office dashboard or portal with email and password |
| Users | All roles (drivers sign in from the app; a driver signing in on the web sees a message, see S-018) |
| Access | `https://app.q8hub.com/login`, or any protected page before sign-in redirects here (S-006) |
| Elements | "Email" field, "Password" field, "Sign in" button, "New account" link, "Forgot password" link (shown only when outgoing email is configured on the server), and the English / العربية switch at the top |
| Result | Direct entry if the account has one company, the company picker (S-008), or company creation (S-009) if it has none |
| Security | Session tokens are kept in httpOnly cookies that JavaScript cannot read, and every write request needs a CSRF header (verified in the automated test smoke, steps 4 and 5) |

### S-002 · Sign-in error

![S-002 Sign-in error message](../screenshots/special-en/S-002.png)

A wrong email or password shows "Wrong email or password" without saying which one. Too many attempts are refused for a while with "Too many attempts; wait a little".

### S-003 · New account

![S-003 Create account](../screenshots/special-en/S-003.png)

Fields: name, email, password (at least 8 characters). "Create account" then moves on to company creation. "I have an account" returns to sign-in.

### S-004 · Password recovery

![S-004 Password recovery](../screenshots/special-en/S-004.png)

Enter the email and press "Send reset link"; a link valid for a limited time arrives. **Important limit**: this works only when outgoing email (SMTP) is configured on the server. It was configured in the capture environment for testing; on the pilot site there is no outgoing email yet, so the link is hidden. Current workaround: the platform admin sets a temporary password from GitHub Actions (the `set-password` workflow).

### S-005 · New password (from the reset link)

![S-005 New password](../screenshots/special-en/S-005.png)

Opens from the reset link. "New password" field then "Save and sign in". An expired or invalid link is refused on save.

### S-006 · Redirect to sign-in

![S-006 Redirect to sign-in](../screenshots/special-en/S-006.png)

Opening any protected page without a session (such as `/tasks`) redirects to `/login?next=/tasks`, and after sign-in you return to the requested page.

### S-007 · Sign in with phone number (not available now) ⛔

![S-007 Phone sign-in (Arabic UI)](../screenshots/special-ar/S-007.png)

It exists in the code and is tested, but it is **hidden on the site** because sending the verification code needs a Kuwaiti SMS provider that is not contracted yet (the server answers 503). This image comes from a test build with the option turned on (`LOGIN_PHONE=1`), captured in Arabic only. In the driver app the link appears but shows "Phone sign-in is not available now, sign in with email".

### S-008 · Company picker

![S-008 Company picker](../screenshots/special-en/S-008.png)

Shown when the account belongs to more than one company. Each row shows a company name and the user's role there; pressing it enters that company. To switch later: "Sign out" and sign in again.

### S-009 · Create the company (first time)

![S-009 Create company (Arabic UI)](../screenshots/special-ar/S-009.png)

Shown to an account with no company: "Company name", then pick at least one activity from the list (grouped by readiness: ready for operation, pilot, needs approval), then "Create company (free trial)". The user becomes the company "owner" and the trial plan starts. Captured in Arabic only.

![S-009-e1 Error when no activity is picked (Arabic UI)](../screenshots/special-ar/S-009-e1.png)

**Error state**: pressing the button without picking an activity shows "Choose at least one activity".

### S-019 · Accept an invitation

![S-019 Accept invitation](../screenshots/special-en/S-019.png)

An admin sends an invitation from Settings › Users and permissions › "Create invitation" and gets a link valid for 7 days (they send it by any means; it is emailed if email is configured). The invitee opens the link and sees the company name, role and email, types a name and password (at least 8 characters), then "Accept invitation and sign in". The link works once.

## 2.2 What each role sees after sign-in

The side menu is built from the role's permissions, so a screen the user has no permission for never appears. The images below come from the company "عرض: التوصيل" (Demo: Delivery), with one account per role. They are the actual check of the roles matrix in chapter 8.

### S-011 · Dispatcher

![S-011 Dispatcher](../screenshots/special-en/S-011.png)

Sees operations, fleet, customers, contracts, reports and settings (read-only), but not invoices or receivables.

### S-012 · Accountant

![S-012 Accountant](../screenshots/special-en/S-012.png)

Sees every screen including invoices and receivables, edits customers and billing, but does not assign tasks.

### S-013 · Branch supervisor

![S-013 Branch supervisor](../screenshots/special-en/S-013.png)

Sees operations, fleet, customers and settings, limited to their branches when a scope is set. Does not see invoices, receivables or reports.

### S-014 · Technical expert

![S-014 Technical expert](../screenshots/special-en/S-014.png)

A limited role: dispatch board, tasks, the activity screen and settings read-only, plus approving technical constants (such as concrete values) only.

### S-017 · Admin with a temporary password (forced change)

![S-017 Forced password change](../screenshots/special-en/S-017.png)

A user that an admin added with a password is sent at first sign-in to Settings › My account with the message "Your current password was set by the company admin. Change it first to use the platform", and cannot open any other screen before changing it.

### S-015 · Customer (customer portal)

![S-015 Customer portal](../screenshots/special-en/S-015.png)

A customer account sees "My orders" only: its customer's tasks with reference, type, time, details, status and driver. It can cancel an order that is not assigned yet and send a "New order":

![S-015-m1 New order from the portal](../screenshots/special-en/S-015-m1.png)

It cannot open any staff endpoint (verified in the automated test smoke, step 23).

### S-016 · Employee (vehicle requests)

![S-016 Employee page](../screenshots/special-en/S-016.png)

An "employee" account in a company with the internal fleet activity sees "Vehicle requests" only: "Request a vehicle" and the "My requests" list. When their department is not linked, the page shows "Your department is not set yet: ask the fleet office to link your account to your department".

![S-016-m1 Vehicle request form](../screenshots/special-en/S-016-m1.png)

### S-018 · A driver account on the web

![S-018 Driver account on the web](../screenshots/special-en/S-018.png)

Drivers do not enter the office dashboard; the page shows "This account is for the driver mobile app" with a "Sign in" link.

### S-010 · Platform admin (platform panel)

![S-010 Platform panel](../screenshots/special-en/S-010.png)

The "Platform › Platform panel" section appears only to a platform admin (added from the database or the `platform-admin` workflow; no company can grant itself this right). Tabs:

![S-010-t1](../screenshots/special-en/S-010-t1.png)

![S-010-t2](../screenshots/special-en/S-010-t2.png)

![S-010-t3](../screenshots/special-en/S-010-t3.png)

What can be done (verified in the automated test platform, steps 1 to 9): see every company with its numbers and status, create a plan with limits (vehicles, drivers, users, monthly tasks, allowed activities), move a company to a plan with a written reason, record a manual payment that keeps the company active until a date, start the grace period, suspend (blocks sign-in without deleting data), and the "System status" tab. **Limit**: no subscription payment gateway is enabled, so payments are recorded by hand. In the capture environment the background jobs were turned off, so the background jobs table in "System status" was not verified (see chapter 11).

## 2.3 Public pages (no account)

### S-020 · Order tracking page for the receiver

![S-020 Tracking page](../screenshots/special-en/S-020.png)

One link per delivery order, which the office sends to the receiver. It shows the company name, the current stage on a bar (order received, rider assigned, on the way, at the door, delivered), the **receiver code** that the receiver gives the rider only at handover, the area, the order history, and the rider's first name and location while on the way. It does not show the receiver's phone number. It refreshes every 30 seconds, and the code disappears after delivery.

### S-021 · Invalid tracking link

![S-021 Invalid link](../screenshots/special-en/S-021.png)

"The link is invalid or has expired".

### S-022 · Page not found

![S-022 404 page](../screenshots/special-en/S-022.png)

## 2.4 Language and appearance

- **Language**: the "English / العربية" button at the top of every page. The choice is saved in the browser, and the English UI flips to left to right. Arabic screenshots of every screen are in the Arabic edition of this guide.
- **Dark mode**: follows the device or browser setting automatically; there is no button inside the platform. Dark-mode examples sit under the chapter 3 screens ("Dark mode").

## 2.5 My account and security (Settings › My account)

From Settings › My account (see [W-021-t6](#w-021-t6)): change password, turn on **two-step verification** (TOTP) with an authenticator app and 10 recovery codes, see open sessions on devices and end any of them, or "Sign out of all other devices". With two-step verification on, the code is asked after the password at sign-in (a "Verify" step with a "Recovery code" option).

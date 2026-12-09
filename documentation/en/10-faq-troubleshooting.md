# 10. FAQ and troubleshooting

## 10.1 Frequently asked questions

**How do I sign in the first time?** From `app.q8hub.com` → "New account" → create the company (T-01). If your company admin added you, you get an invitation or a temporary password that you change at first sign-in.

**Why don't I see "Sign in with phone number"?** Sending the verification code needs an SMS provider that is not contracted yet. Sign in with email and password.

**How does a driver sign in?** The office adds them under "Drivers" with an email and password, and the driver uses them in the app. A driver account does not open the office dashboard.

**I work for more than one company. How do I switch?** "Sign out", then sign in and pick the other company (S-008). In the app: "Sign out" from the menu, then sign in.

**Why can't I see a certain screen?** The menu shows only what your role allows (chapter 8), and activity screens appear only when the activity is enabled in Settings › Activities and the plan allows it.

**How do I change the language?** The "English / العربية" button at the top of the page; in the app, on the sign-in screen or from the menu.

**Is there a dark mode?** Yes, it follows the device setting automatically.

**Is the driver tracked outside working hours?** No. Location is sent only while a shift is open, stops when it ends, and is deleted after 90 days.

**Does the app work without internet?** Yes for actions: they are saved on the device and sent when the network returns. Signing in and starting a shift for the first time need a connection.

**Can I delete a task or an invoice?** There is no hard delete. A task is cancelled with a reason, an issued invoice is cancelled with a reversing entry, and a payment is reversed. All of it stays in the log.

**Does the platform hold customers' money?** No. It only records what the driver collected and what was handed to the office and the merchant.

**How do I export data?** Reports → "Download CSV". There is no PDF export for reports; invoices print from the browser.

**Are there notifications for drivers or customers?** Not yet: no SMS and no mobile push. The receiver follows through the tracking link, and the driver sees tasks when opening the app.

## 10.2 Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| "Wrong email or password" | Typo or the account does not exist | Check the email; use "Forgot password" if shown, or ask the admin for a temporary password |
| "Too many attempts; wait a little" | Repeated sign-in or code attempts | Wait a quarter of an hour, then try again |
| "This account is for the driver mobile app." | You signed in on the web with a driver account | Use the app |
| "This account is not linked to any company" (app) | The driver is not added or was suspended | Ask the office to add or reactivate you |
| Settings › My account opens by itself and you cannot leave | Your password is a temporary one from the admin | Change the password first (S-017) |
| "You don't have permission for this action" (403) | Your role lacks this action, or it is outside your branch scope | Ask the admin to change your role or scope |
| "Not found or outside your scope" (404) | The record belongs to another company or branch, or the link is gone | Check the selected company and your scope |
| "Conflict: …" (409) | Driver or vehicle booked, someone else just edited the record, or the vehicle has a critical defect | Refresh; pick another driver or vehicle; close the defect |
| "You have reached your subscription plan's limit for …" (402) | Over the plan limit | Contact the platform administration to upgrade |
| "The company's subscription is overdue" banner | The paid period or trial ended | Pay before the grace period ends, or sign-in stops (data is kept) |
| "Server error; please try again" (500) | Temporary fault | Try again; if it repeats, report the time and screen to the platform administration |
| App: "No connection" bar | Network down | Keep working; actions are sent automatically |
| App: "The server rejected some actions" | The office changed the task (cancelled or reassigned it) while you were offline | Read the reason, press "OK", and contact the office |
| App: "Receiver code is incorrect" | The receiver gave a wrong code | Ask them to open the tracking link; after 5 attempts it locks, so use "Photo" |
| App: "Odometer is below the last recorded reading for the vehicle" | Wrong reading | Enter the correct reading |
| The map is grey | The tile server is unreachable | Check the internet; commercial use needs a licensed map provider |
| GPS device points do not appear | Device not registered, wrong key, or TCP gateway off | Check "Tracking devices"; the Teltonika gateway needs port 5027 opened on the server |
| Employee: "Your department is not set yet" | The account is not linked to a department | The fleet office links it from Company fleet › Departments |

## 10.3 Error messages and their meaning

| Message | Code | Meaning |
|---|---|---|
| You don't have permission for this action | 403 | Role or scope does not allow it |
| Not found or outside your scope | 404 | Does not exist or belongs to another scope |
| Conflict: … / Conflicts with the current state; refresh the page | 409 | Overlapping booking or an outdated copy of the record |
| You have reached your subscription plan's limit for … | 402 | Plan limit |
| Too many attempts; wait a little | 429 | Protection against repeated attempts |
| Server error; please try again | 5xx | Server fault |
| The request could not be completed | other | Shown with the server's reason when there is one |
| Choose at least one activity | — | Creating a company without an activity |
| The link is invalid or has expired | — | Invalid tracking, invitation or reset link |

## 10.4 Account recovery

1. **By email**: "Forgot password" on the sign-in screen → link by email → new password (S-005). Needs outgoing email configured on the server (not configured on the pilot site now).
2. **Through the company admin**: removes your access and adds you again with a temporary password, or sends an invitation.
3. **Through the platform administration**: the `set-password` workflow in GitHub Actions sets a temporary password for a given email (for emergencies).
4. **Lost two-step verification device**: use one of the ten recovery codes.

## 10.5 Connectivity problems

- The office dashboard always needs internet (it does not work offline).
- The app works offline for actions and shows how many are waiting to send.
- If the app is connected to the wrong server (testers): sign-in screen › "Server" → change the address.

## 10.6 Contacting support

**There is no support channel inside the platform at present** (no phone, email or chat in the dashboard or app). What actually exists:

- Users contact their **company admin** (permissions, accounts, adding drivers).
- The company admin contacts the **platform administration** (plans, limits, subscription, faults) by whatever means was agreed outside the platform.
- The plan-limit message says "contact the platform administration" without giving a contact method; adding a clear support channel is listed in the incomplete features report.

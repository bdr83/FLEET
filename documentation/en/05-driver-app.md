# 5. Driver app (iOS and Android)

One app for drivers, riders, technicians, crew leads and attendants, built with Flutter for iPhone (TestFlight) and Android (APK). The images in this chapter come from the web build of the same app (same code) at Pixel 7 size, connected to a local server with demo data. **Screenshots on real iPhone and Android devices were not captured in this round** (the documentation environment has no iOS or Android emulator), but the interface is the same. The app was captured in Arabic; the English UI is shown in D-08.

> **New design under review**: pull request 46 (driver app redesign: "Today" screen, bottom tabs, new theme) is open and not merged. This chapter documents the current version on `main`. A preview of the new design is in section 5.6.

## 5.1 Sign-in

### D-01 · Sign-in screen

![D-01 App sign-in](../screenshots/annotated/driver/light-01-login.png)

1. **Language button** "English / العربية": switches the app language and remembers the choice.
2. **Email**: the one the office set for the driver on the drivers page (W-008).
3. **Password**.
4. **"Sign in" button**.
5. **"Sign in with phone number"**: currently shows "Phone sign-in is not available now, sign in with email" because there is no SMS provider ⛔.
6. **Server**: shows the server address in use; it can be changed for testing only.

The session is kept in the device's secure storage (Keychain / Keystore), so the driver does not sign in every time.

### D-02 · Sign-in error

![D-02 Sign-in error](../screenshots/driver/light-03-login-error.png)

"Wrong email or password". Other possible messages: "This account is not linked to any company. Ask the office to add you as a driver", "Too many attempts, try again in a quarter of an hour", and a "Two-step verification" step when it is on for the account (written in the code, not tried on a device ⚠️).

### D-03 · Company picker

![D-03 Company picker](../screenshots/driver/light-04-pick-company.png)

A driver added to more than one company picks one. (The image shows two companies with the same name because the demo data was created twice.)

## 5.2 Home screen and shift

### D-04 · Home: shift closed and my tasks

![D-04 Home](../screenshots/annotated/driver/light-05-home.png)

1. **Driver name**.
2. **Sync status**: a cloud with a tick = "everything sent", or the number of actions "waiting to send".
3. **Menu**: language and "Sign out".
4. **Shift status**: "Shift closed — start the shift to receive tasks and share your location with the office".
5. **"Start shift"**.
6. **My tasks**: tasks assigned to this driver.
7. **Task card**: reference, address, receiver name.
8. **Task status** ("assigned to you", "in progress"…).
9. **Amount to collect** on delivery if any ("Collect 7.500 KWD"), or "on account".

**No data**: "No tasks are assigned to you now". **No network**: a bar "No connection. Your work is saved on the device and sent automatically (n)". **Server rejection**: "The server rejected some actions" with details and an "OK" button.

### D-05 · Start shift

![D-05 Start shift](../screenshots/annotated/driver/light-06-start-shift.png)

1. "Start shift" dialog.
2. **Vehicle**: from the company's available vehicles, or "No vehicle (on foot or private vehicle)".
3. **Odometer reading (km)**: optional in delivery, required in some activities.
4. **"Start"**.

If the company turned on "mandatory pre-trip inspection", the checklist appears before the shift (the screen exists in the code and was not tried on a device ⚠️).

### D-06 · Shift open

![D-06 Shift open](../screenshots/driver/light-07-shift-open.png)

"Shift open since 08:10", the vehicle, and "Your location is shared with the office until you end the shift". **Location is sent during the shift only** (verified: it reaches the dispatch board and stops after the shift ends; test driver_web, steps 8 and 9). "End shift" asks "End the shift?", and the shift cannot end while a task is in progress ("You have a task in progress.").

### D-07 · Dark mode

![D-07 Dark mode](../screenshots/annotated/driver/dark-05-home.png)

Follows the phone setting automatically.

### D-08 · English UI

![D-08 English](../screenshots/driver/en-01-login.png)

![D-08b Company picker in English](../screenshots/driver/en-02-pick-company.png)

Note: in the second image part of the company name was translated ("عرض: Driver supply"). Data names should not be translated. Listed in the issues report.

## 5.3 Running a delivery task (full example)

Verified in the automated test `driver_web` (9 steps passed).

### D-10 · Task card and stages

![D-10 Task card](../screenshots/flows/driver/driver_web/a03-task.png)

Shows the reference, current status ("in progress", "pick up the parcel"), address with a **"Navigate"** button (opens Google Maps), receiver name and phone with a **call** button, and the amount to collect. The bottom buttons show only the next stage, in order: "Accept task" → "Arrived at pickup" → "Picked up parcel" → "Start delivery" → "Arrived at receiver" → "Deliver", plus "Could not complete" to record a failure reason and then return to sender.

### D-11 · Delivering with the receiver code

![D-11 Wrong code](../screenshots/flows/driver/driver_web/a04-wrong-pin.png)

1. If the order carries an amount, the driver first confirms "I received 7.500 KWD in cash" (the order cannot be delivered before the amount is collected).
2. Picks "Receiver code" (or "Photo", which the office reviews).
3. Enters the 4-digit code that the receiver sees in the tracking link (S-020).
4. A wrong code is refused at once: "Receiver code is incorrect". It locks after 5 attempts.
5. The correct code completes delivery and returns to the list, and the amount is recorded as cash held by the driver.

### D-12 · After ending the shift

![D-12 Shift closed after delivery](../screenshots/flows/driver/driver_web/a05-shift-ended.png)

## 5.4 Activity screens in the app

Each activity changes the task card and its stages. Images come from passing automated tests (except where noted).

| ID | Activity | Image | What the driver does | Test |
|---|---|---|---|---|
| D-20 | Concrete: mixer trip | ![](../screenshots/flows/driver/driver_concrete/m01-load.png) | Accept, load (starts the concrete age timer), depart, arrive, start pour, end pour | driver_concrete ✅ 6/6 |
| D-21 | Concrete: delivery ticket | ![](../screenshots/flows/driver/driver_concrete/m02-ticket.png) | Poured and returned quantity (more than the load is refused), site engineer name, optional photo, "Confirm ticket and finish load" | ✅ |
| D-22 | Driver supply: shift | ![](../screenshots/flows/driver/driver_staffing/st01-shift.png) | Shift card (hours, day, order, site, customer contact), one-tap "Check in" (opens two hours before the shift and sends location), then check out | driver_staffing ✅ 5/5 |
| D-23 | Driver supply: after check-in | ![](../screenshots/flows/driver/driver_staffing/st02-checked-in.png) | "Check out" or early leave with a reason | ✅ |
| D-24 | Internal fleet: trip | ![](../screenshots/flows/driver/driver_internal/in02-out.png) | Take the vehicle with odometer and fuel; an odometer below the last reading is refused ("Odometer is below the last recorded reading for the vehicle"), then "Returned the vehicle" | driver_internal ✅ 5/5 |
| D-25 | Distribution: stop | ![](../screenshots/flows/driver/driver_distribution/dd02-stop.png) | Delivered and returned quantity per item (not above plan), receiver name, cash collected, "Confirm delivery" | driver_distribution ✅ 5/5 |
| D-26 | School transport: attendant's trip | ![](../screenshots/flows/driver/driver_school/sc02-blocked.png) | Students with guardians' phones, boarded / dropped / absent, child handover with the receiver's name; the trip cannot end with students still on the bus | driver_school ✅ 4/4 |
| D-27 | Technical service: visit result | ![](../screenshots/flows/driver/driver_service/sv02-done.png) | Fixed / needs another visit / not fixed, work done, parts used, name of the customer who received it | driver_service ⚠️ flaky (see chapter 11) |
| D-28 | Waste collection: run | ![](../screenshots/flows/driver/driver_waste/ws02-ticket.png) | For each point "collected" or "not collected" with a reason, then "Dump at landfill (weighbridge ticket)" | driver_waste ✅ 5/5 |
| D-29 | Taxi: ride | ![](../screenshots/flows/driver/driver_taxi/tx01-ride.png) | Arrive, pick up, drop off with kilometres and payment method | driver_taxi ✅ 4/4 |
| D-30 | Staff transport | ![](../screenshots/flows/driver/driver_shuttle/sh02-board.png) | Record passengers boarding at each stop | driver_shuttle ✅ 4/4 |
| D-31 | Car rental: handover | ![](../screenshots/flows/driver/driver_rental/rn02-handover.png) | Hand the car to the customer and take it back with odometer and fuel | driver_rental ✅ 4/4 |

The other activities (road freight, cold chain, courier, moving, containers, tankers, equipment, oil and gas, cranes, utilities, security, pest control, landscaping, tours) have their stages in the app and automated tests in the repository, but **were not captured in this round** (⚠️ not visually verified).

## 5.5 Working offline

Every action (stage, delivery, check-in, ticket) is saved in a queue on the device with a unique operation number and sent in order when the network returns; the server ignores duplicates. Anything the server rejects (for example because the office cancelled the task) is shown to the driver in the "The server rejected some actions" dialog. This behaviour is covered by unit tests in `apps/driver/test`; a real network loss was not captured in this round.

## 5.6 Preview of the new design (PR 46, not merged)

These images come from the PR 46 branch, not from `main`. They become the interface after the merge and a new TestFlight build, and this chapter will need an update then.

| | | |
|---|---|---|
| ![](../screenshots/driver-pr46-preview/01-login.png) | ![](../screenshots/driver-pr46-preview/04-today-shift.png) | ![](../screenshots/driver-pr46-preview/light-05-tasks.png) |
| ![](../screenshots/driver-pr46-preview/light-06-profile.png) | ![](../screenshots/driver-pr46-preview/dark-02-today.png) | ![](../screenshots/driver-pr46-preview/07-english-today.png) |

## 11.5 How verification was done

- **Environment**: code from `main` at `34388ad` (without PR 46), full local run: PostgreSQL 16 + PostGIS, the NestJS API, the Next.js office dashboard (production build `next build`), and the web build of the driver app (Flutter 3.50.2). The live site was not used, and no real data or passwords were used.
- **Data**: `scripts/demo-seed.mjs` created 25 demo companies (twice), test accounts for each role (`<role>@demo.q8hub.com`); the warehouse and store-orders activities were added to the courier company to capture them, and a contract, work order and invoice were created to capture the detail pages.
- **Capture**: Playwright scripts in `documentation/tools/` open every page, every tab and every "add/new" dialog (opening the form only, without saving), and extract headings, buttons, fields and tables from the page itself, so the generated content of chapters 3 and 4 matches what actually appears.
- **Tests**: every browser test in the repository was run (33 for the web, 12 for the app), saving an image for each important step.
- **Roles**: actual sign-in with one account per role, comparing the visible menu with the matrix.

## 11.6 Failed and unverified results

| Item | Result | Details |
|---|---|---|
| Test `platform` step 10 (background jobs table in "System status") | Not verified ⚠️ | Failed because the documentation environment ran the API with `MAINTENANCE_DISABLED=1`, so background jobs do not run. Steps 1 to 9 pass. Needs a re-run without that setting |
| Test `driver_service` (technician visit result) | Flaky ⚠️ | Passed once and failed twice: the test reads the visit status right after recording the result, before the next finish action leaves the queue. The database shows both tasks ended "completed", so the behaviour is correct and the test needs a wait |
| React error #418 in the English UI | Partial pass ⚠️ | Appears in the browser console on all activity screens (W-031 onwards) in English: server text differs from browser text after translation. The page works and looks right, but the error should be fixed |
| Part of data names translated in the English app | Issue ⚠️ | "عرض: Driver supply" in the company picker (D-08): company names should not be translated |
| Driver app on real iPhone and Android devices | Not verified ⚠️ | Images come from the web build of the same code; no emulator in the documentation environment |
| App screens for 14 activities (freight, cold chain, courier, moving, containers, tankers, equipment, oil and gas, cranes, utilities, security, pest, landscape, tours) | Not visually verified ⚠️ | They have automated tests in the repository, but these were not run or captured in this round |
| Pre-trip inspection and two-step verification in the app | Not verified ⚠️ | Present in the code, not tried on a device |
| Offline work | Not visually verified ⚠️ | Covered by unit tests only |
| Map tiles | Not visually verified ⚠️ | The background is grey in the images because the capture environment cannot reach the tile server |
| Phone sign-in | Blocked ⛔ | No SMS provider (the server answers 503 on the site) |

The full list of incomplete features is in the [incomplete features and issues report](../INCOMPLETE_FEATURES_REPORT.md).

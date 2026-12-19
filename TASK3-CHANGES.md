# Task 3 overlay manifest

Copy all archive contents over the existing Task 2 repository root; preserve .git, server/.env and private settings. These paths are relative to festival/. This comparison uses the supplied Task 2 archive as baseline. Local edits added after that archive may differ.

## New files
- `API.md`
- `TASK3-VERIFICATION.md`
- `client/src/pages/Final.jsx`
- `client/src/services/operation.js`
- `server/models/Final.js`
- `server/routes/finalRoutes.js`
- `server/scripts/prepareTask3.js`
- `server/services/finalCommon.js`
- `server/services/financeService.js`
- `server/services/programService.js`
- `server/services/resultsService.js`
- `server/tests/final.test.js`
- `TASK3-CHANGES.md`

## Modified files
- `IMPLEMENTATION-REPORT.md`
- `.gitignore`
- `README.md`
- `api/index.js`
- `client/src/App.jsx`
- `client/src/components/FestivalUI.jsx`
- `client/src/components/Navbar.jsx`
- `client/src/index.css`
- `client/src/pages/AdminDashboard.jsx`
- `client/src/pages/EventDetails.jsx`
- `client/src/pages/Events.jsx`
- `client/src/pages/Organizer.jsx`
- `client/src/pages/Registration.jsx`
- `server/.env.example`
- `server/app.js`
- `server/models/Event.js`
- `server/package.json`
- `server/routes/festivalRoutes.js`
- `server/routes/registrationRoutes.js`
- `server/server.js`
- `server/services/eventService.js`
- `server/services/festivalService.js`
- `server/services/policy.js`
- `server/services/registrationService.js`
- `server/tests/festival.test.js`
- `server/tests/registration.test.js`

## Removed files
- `render.yaml`

The previously unused render.yaml is not required for the existing full-stack Vercel deployment. Do not delete the existing Git history or any .env files.

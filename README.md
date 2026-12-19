# TechFest — University Technology Festival

Complete MERN application for CSC336 Tasks 1, 2 and 3: accounts, festival policy, catalog, workshop/team registration, program and venues, simulated invoices/payments/refunds, attendance, three-judge evaluations, versioned results, appeals and audit history. React + Vite, Node.js + Express, MongoDB Atlas; full-stack Vercel deployment is retained.

## Run locally (PowerShell / VS Code)

Node 22+ and MongoDB Atlas (or a local replica set) are required. A standalone MongoDB does not support the transactions used by this application.

**Upgrade your existing Task 2 project in place.** Back up the source and database first. Overlay the ZIP's `festival/` contents into your existing Git repository. Keep your existing `.git/`, `server/.env`, and any private local settings. Do not initialize a new repository or overwrite the production database. New collections initialize automatically; existing confirmed entries receive invoices from their original confirmation times, including entries later withdrawn.

In the repository root:

```powershell
npm ci --prefix server
npm ci --prefix client
npm run dev --prefix server
```

In another terminal:

```powershell
npm run dev --prefix client
```

Open http://localhost:5173. For a **new empty database only**, copy `server/.env.example` to `server/.env`, configure it privately, then run `npm run seed:admin --prefix server` and `npm run seed:submission --prefix server`. Never reseed the existing festival.

## Task 3 navigation

| Role | New destinations |
|---|---|
| Public | Program (day/venue filters; unscheduled/canceled records), Competition Results (competition and immutable version selection), Event Details with session |
| Participant | My Schedule, My Statements (simulated payment by original captain/entrant), My Results & Appeals; all Task 2 views retained |
| Organizer | Manage Events → Program & Attendance, Competition Results; View Entries shows allowance and session conflict blockers |
| Administrator | Festival Operations → Venues, Finance, Cancellations, Appeals, Audit |
| Judge | Judge Dashboard (identity and assignments) → View Competition, private drafts/submitted versions |

Amounts are integer PKR; all festival times are Pakistan time, minute precision. No real payment or card/bank integration is included. Scores use integer arithmetic until display. Existing role permissions and prior publication/registration policies continue to apply.

## Prepare assessment access and program

Use the existing administrator and both organizer accounts. Create three dedicated judge accounts from **Admin Dashboard → Users → Create User**, and register a dedicated participant (or reuse the existing dedicated Task 2 participant). Share passwords only privately.

Alternatively, add real values for ADMIN_*, DEMO_ORGANIZER_A_EMAIL, ORGANIZER_A_PASSWORD, DEMO_ORGANIZER_B_EMAIL, ORGANIZER_B_PASSWORD, TASK2_PARTICIPANT_* and TASK3_JUDGE_1/2/3_EMAIL/PASSWORD to your **private** `server/.env` (see example). Run:

```powershell
npm run prepare:task3 --prefix server
```

The script verifies existing credentials, creates missing dedicated participant/judges, and backfills invoices. It does not reset the clock or existing users. To additionally create a 96-seat assessment venue and allocate existing unscheduled published events into nonconflicting one-hour sessions (three selected assessment judges for every newly allocated competition), run:

```powershell
npm run prepare:task3 --prefix server -- --program
```

The optional program preparation preserves existing allocations and skips events that cannot fit; inspect its output and manually allocate any remaining event if desired. Check the program and judge assignments after running it. Do not advance the production clock to exercise irreversible workflow tests: use a separate demo/test database for those. An event with closed registration is still schedulable, but it cannot admit new entries.

## Verify

Use `TASK3-VERIFICATION.md` for the document-to-feature mapping and manual assessment workflow; `TASK2-VERIFICATION.md` covers earlier registration functions. API operation documentation is in `API.md`.

Automated tests use only a disposable replica-set database named **festival_test**; never point it at your actual festival database.

```powershell
$env:TEST_MONGODB_URI = 'YOUR_PRIVATE_TEST_DATABASE_URI'
npm test --prefix server
npm run build --prefix client
Remove-Item Env:TEST_MONGODB_URI
```

## Deploy to the existing HTTPS site

Keep the existing private GitHub repository and Vercel project. The root `vercel.json` builds `client/dist` and routes `/api/*` to the Express serverless function at `api/index.js`. Use the repository root as Vercel's root directory. Preserve MONGODB_URI, JWT_SECRET, JWT_EXPIRES_IN, NODE_ENV=production and CLIENT_ORIGIN (exact HTTPS origin with no trailing slash) in Vercel environment variables. Leave VITE_API_URL unset. Verify Atlas permits the deployment to connect.

```powershell
git status --short
git check-ignore server/.env
git ls-files | Select-String -Pattern '\.env$|private-access|assessment-access|credentials'
git add .
git --no-pager diff --cached --name-only
git commit -m "Implement final festival program, finance, attendance, judging and appeals"
git pull --rebase origin main
git push origin main
git rev-parse HEAD
```

If a merge conflict occurs, resolve it before pushing; never force-push. Verify that no actual credentials or exports are staged. Vercel should deploy the same main commit. Check `https://YOUR-SITE/api/health` and sign in on the HTTPS site in an incognito window; also test on mobile.

Privately submit the HTTPS site URL, API base URL (same origin + `/api`), private GitHub repository URL, exact deployed commit ID, and dedicated access for **administrator, Organizer A, Organizer B, participant, Judge 1, Judge 2 and Judge 3**. Give your instructor repository access. Keep all passwords, tokens, connection strings and private test-access documents out of GitHub. If passwords were committed during Task 1, removing them from the latest README does not remove them from Git history: rotate those passwords and revoke old sessions.

## Structure

`client/` React · `server/` Express models, policies, services, routes and tests · `api/` Vercel adapter. Read `IMPLEMENTATION-REPORT.md` for earlier implementation notes and `TASK3-VERIFICATION.md` for the final upgrade.

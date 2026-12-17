# TechFest — University Technology Festival Management System

A MERN application built from the university assignment. The 11 named views and the judge account identity screen use React Router and real Express/MongoDB APIs. No payment or event-entry booking is included because the assignment only requires participant account registration, discovery, profile management and viewing open events.

## Quick start (Windows PowerShell)

Requirements: Node.js 24 recommended (Mongoose 9 / React Router 7), npm, MongoDB Atlas or a local MongoDB **replica set**. Atlas is a replica set and supports transactions. Do not copy generated example credentials into a repository.

Extract the supplied ZIP to a fresh folder. Copy your private `server/.env` from the working Module 1 folder into the new project's `server` folder; otherwise copy `.env.example` to `.env` and fill in the variables. Do not replace your password or secrets with placeholders.

From the project root, in two terminals:

```powershell
cd server
npm ci
npm run dev
```

```powershell
cd client
npm ci
npm run dev
```

Open http://localhost:5173. API: http://localhost:5000/api/health. The Vite proxy routes /api to the backend. If port 5173 is busy, stop the old development server so the configured origin remains correct.

### Existing user accounts
The app retains the User and Session schema from Module 1. Point it at the existing `festival` database to reuse your existing accounts. `npm run seed:admin` creates the first administrator from ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD if it does not exist. It does NOT change an existing account password.

If any previous credentials were exposed, rotate the Atlas database user's password and JWT secret, put the new values in the private .env, and run `npm run reset:admin` with the new ADMIN_PASSWORD set in .env. This changes the existing administrator password and deletes their sessions. Restart the server after rotating secrets. Keep the database user scoped to the application database rather than granting unnecessary cluster-wide privileges.

## Submission data: one command to configure a valid festival

Run this **before manually configuring dates or creating events** if you want the provided demo dataset. It is designed for the existing Module 1 database with users but no event records. It will not overwrite existing events, rewind a clock or unlock dates.

In the private `server/.env`, set:
- ADMIN_EMAIL and ADMIN_PASSWORD to the existing administrator's actual credentials.
- DEMO_ORGANIZER_A_EMAIL and DEMO_ORGANIZER_B_EMAIL (use unique emails; defaults are organizer.a@example.com and organizer.b@example.com).
- ORGANIZER_A_PASSWORD and ORGANIZER_B_PASSWORD to distinct strong passwords.
- DEMO_FIRST_DATE optionally in YYYY-MM-DD; defaults to 21 days after the date of seeding in Pakistan.

Then in the server directory:

```powershell
npm run seed:admin
npm run seed:submission
```

The script creates two dedicated organizers (or verifies matching existing dedicated accounts), a configured three-day festival, and seven published events of both formats. It publishes valid windows before their opening and advances the clock to **eight days before the festival**, with 2 Upcoming, 3 Open and 2 Closed events. The organizer-specific workshop overlap limit is checked. Dates lock permanently. It is safe to rerun after successful seeding: it does not change an existing event program. If you already created conflicting festival/event data, use the UI to prepare the program instead; do not delete the application database.

For manual creation: Admin Dashboard → Save festival title, first date and early initial clock → Users → Create User (two organizers) → Organizer Dashboard → Manage Events → Create Event → Publish → Admin Dashboard → Advance Clock. Do NOT advance the clock before publishing your intended events.

## Assignment rules

- Festival configuration: one stable profile ID, three consecutive calendar dates, stored Asia/Karachi clock (YYYY-MM-DDTHH:mm in APIs, UTC instants stored), manually advanced to strictly later minutes only. The calendar is locked on first successful publication, even if all events are later unpublished.
- Event windows are registration windows, **not festival session times**. All opening/closing times precede midnight PKT at the first festival date. Changing the calendar must keep every existing event (including drafts) valid.
- Events: uppercase A–Z/0–9 immutable globally unique code; nonblank title and description; Workshop or Competition; integer capacity 1–24 and integer fee PKR 0–4000. Capacity counts attendees for workshops and teams for competitions.
- Only owners create/edit/publish/unpublish. New records are drafts; draft visibility is owner/admin only. Publication changes require current clock strictly before opening. For published opened events only title/description are editable.
- At most two published workshop registration windows for a given organizer overlap at any instant, including past and future windows. Sweep-line closes before opens at an equal minute; competitions and drafts are excluded. Candidate edits are validated against the full set (excluding the old version of the edited event).
- All policy writes use MongoDB transactions which first acquire a write conflict on the same festival singleton, so concurrent policy writes are serialized. Rejected mutations roll back. This requires a replica set.
- Upcoming: clock < opening. Open: opening <= clock < closing. Closed: clock >= closing. Draft is independent of time. States are calculated from the stored festival clock on every request.
- Home: next 3 published closing times strictly after clock, tie by descending text code. Catalog: Upcoming/Open/Closed, then earliest closing, then descending text code. Explicit fee/closing sorts replace state grouping. Search trims and ignores case, title substring only. Filters combine; 6/page; count before pagination; clear resets query.
- Participant may edit only name and university. Admin creates organizers and judges, searches accounts. Judges have only identity, clock and public navigation. No admin mutation of events.
- Authentication: bcrypt hash and JWT in HttpOnly cookie, backed by revocable session records. Sign Out deletes the session. Backend checks role and ownership; production same-origin HTTPS cookie is Secure and SameSite=Lax. Browser request origins are checked on mutations.

## Routes

| View | Route |
|---|---|
| Home | / |
| Events | /events |
| Event Details | /events/:code |
| Sign In | /signin |
| Register | /register |
| Participant Dashboard | /participant/dashboard |
| My Profile | /participant/profile |
| Organizer Dashboard | /organizer/dashboard |
| Manage Events | /organizer/events |
| Admin Dashboard | /admin/dashboard |
| Users | /admin/users |

Auxiliary judge identity route: /judge/dashboard (preserved from tested Module 1). Every menu includes Home and Events and authenticated menus show Sign Out. URL routing and catalog query parameters survive refresh.

## API reference

| Method | Endpoint | Authorization |
|---|---|---|
| GET | /api/health, /api/festival, /api/home, /api/events | Public |
| GET | /api/events/:code | Public if published; owner/admin for drafts |
| POST | /api/auth/register, /api/auth/login | Public |
| GET | /api/auth/me | Signed in |
| POST | /api/auth/logout | Signed in |
| GET | /api/participant/dashboard, /api/participant/profile | Participant |
| PUT | /api/participant/profile | Participant |
| GET | /api/organizer/dashboard, /api/organizer/events | Organizer |
| POST | /api/organizer/events | Organizer |
| PUT | /api/organizer/events/:code | Owner |
| PATCH | /api/organizer/events/:code/publish, /api/organizer/events/:code/unpublish | Owner |
| GET | /api/admin/dashboard, /api/admin/users | Administrator |
| POST | /api/admin/users | Administrator |
| PUT | /api/admin/festival | Administrator |
| PATCH | /api/admin/festival/clock | Administrator |

Catalog query parameters: search, format, state, sort (default, feeAsc, feeDesc, closingAsc, closingDesc), page. Organizer query search matches code/title. Admin users search matches name/email; role filter is optional.

## Tests and build

Use your existing separate Atlas user with readWrite rights **only to festival_test**. Test data is disposable: test suites verify the database name exactly and delete only records in the relevant collections. Never use the festival application URI as TEST_MONGODB_URI. Use a replica set (Atlas or local) for transaction tests.

```powershell
cd server
$env:TEST_MONGODB_URI="mongodb+srv://festival_test_user:<password>@<cluster>.mongodb.net/festival_test?retryWrites=true&w=majority&authSource=admin"
npm test
npm run test:policy
npm audit
```

URL-encode credentials if required; never copy private credentials into the README. The pure policy tests do not require MongoDB. The full suite contains the original 14 auth tests, six policy tests, and six integration groups including concurrent requests.

```powershell
cd ../client
npm run build
npm audit
```

## Deploy to HTTPS (single Render Web Service, recommended)

The complete React build is served by Express when client/dist exists. This avoids cross-site cookie problems and means you need only one hosting service plus Atlas. The supplied render.yaml is a starter Render Blueprint; you can also configure a Web Service manually.

1. Make sure server/.env.example has placeholders only and .env is ignored. Rotate any exposed secrets. Run the seed command locally against the same Atlas festival database that production will use.
2. Create a PRIVATE GitHub repository. From the root festival directory (not client or server), run:
   ```powershell
   git init
   git branch -M main
   git add .
   git status --short
   git ls-files server/.env
   git check-ignore server/.env
   git commit -m "Complete TechFest MERN festival"
   git remote add origin <your-private-repository-url>
   git push -u origin main
   git rev-parse HEAD
   ```
   Do not commit if .env appears in git status/ls-files or if .env.example contains real credentials.
3. In Render create a Web Service linked to the PRIVATE GitHub repository and branch main, with the root directory left blank:
   - Build: `npm ci --prefix server && npm ci --include=dev --prefix client && npm run build --prefix client`
   - Start: `npm start --prefix server`
   - Health check: /api/health
   - Node version: 24.21.0 (or compatible 24.x)
   - Set NODE_ENV=production, MONGODB_URI (application DB), JWT_SECRET (fresh random value), JWT_EXPIRES_IN=3d, CLIENT_ORIGIN=https://your-render-host.onrender.com (no trailing slash). Replace with the returned real host.
   - In Atlas, allow the hosting service's outbound network addresses. Prefer the provider's outbound IP ranges rather than unrestricted network access.
4. Deploy, open the assigned HTTPS URL in a fresh browser, and check the health endpoint. Test sign-in, refresh, role routes, event listing and admin clock. Ensure the deployed commit matches main. Use the deploy host in CLIENT_ORIGIN; the same HTTPS origin serves all the views and API.
5. Privately submit the live URL, private repository URL, full commit hash, and dedicated administrator/organizer A/organizer B login details. Do not put actual credentials in GitHub.

Optional split frontend hosting: client/vercel.json contains a placeholder backend host; replace it with the actual Render backend host and set CLIENT_ORIGIN to the Vercel HTTPS origin. Leave VITE_API_URL unset so the browser uses the same-origin proxy. Verify cookies in a fresh browser before submission.

## Fresh-browser manual checklist
- Home shows title, dates, profile ID, clock, published total and sorted deadlines. Links open the correct event.
- Events combines search/format/state, default and explicit sorting, six items/page, next/previous, empty state and Clear Filters.
- Register participant; duplicate email case-insensitive rejection; sign in with wrong password rejected.
- Participant dashboard only shows Open events; My Profile can change name and university only; refresh and sign out.
- Organizer owns drafts; search by title or code; create with valid and invalid field values; publish only before opening; try a third overlapping workshop and verify unchanged counts; unpublish before opening and retry; check another organizer's event cannot be edited.
- Administrator Users creates organizer and judge; search/filter existing accounts. Admin Dashboard shows totals, calendar lock and current clock. Advance past opening/closing boundaries; refresh other views to confirm all states agree. Equal/backward clock rejected.
- Judge logs in and sees identity, but cannot open organizer/admin routes.
- Check direct URLs and refresh, sign out then direct restricted URL, and mobile menu.

## File organization

`server/models`: User, Session, Festival, Event. `server/services`: shared policy and transactional festival/event operations. `server/routes`: REST routes. `client/src/pages`: distinct views. `client/src/components`: reusable navigation and display. `server/tests`: tests. `server/scripts`: seed and reset tools.

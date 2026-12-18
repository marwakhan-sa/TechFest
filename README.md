# TechFest — University Technology Festival

TechFest is a MERN stack application implementing Task 1 (festival policy, accounts and event catalog) and Task 2 (participant entries, teams, invitations, waiting claims and notices).

## Live Deployment

- **Live Website:** https://techfest-gamma-blond.vercel.app
- **GitHub Repository:** https://github.com/marwakhan-sa/TechFest
- **Branch:** main
- **Hosting:** Vercel
- **Database:** MongoDB Atlas

## Testing Accounts

The following dedicated accounts are available for application testing and evaluation.

| Role | Email | Password |
|---|---|---|
| Administrator | admin@example.com | admin12345!|
| Organizer A | organizer.a@example.com |OrganizerAPassword123! |
| Organizer B | organizer.b@example.com  | OrganizerBPassword123!  |
| Judge       | judge@example.com        | Judge123!
| Participant 1 | participant1.@gmail.com | Participant123!|
| Participant 2| participant2.@gmail.com | Participant123!|

Testing credentials are shared separately with the evaluator in accordance with the assignment submission requirements.

## Run Locally (PowerShell / VS Code)

Requirements: Node 22+ and MongoDB Atlas (or a local replica set). Transactions require a replica set; a standalone MongoDB is not sufficient.

1. Keep your existing private `server/.env`. Copy `server/.env.example` only for a new installation, and supply your Atlas URI, JWT secret and local client origin. Never commit .env files.

2. Open a terminal at the festival root:

   ```powershell
   npm ci --prefix server
   npm ci --prefix client
   npm run dev --prefix server
   ```

3. Open another terminal at the same root:

   ```powershell
   npm run dev --prefix client
   ```

4. Open http://localhost:5173. Your existing Task 1 database and accounts are retained. The new collections are initialized automatically.

For a **new, empty database only**, configure ADMIN_* and organizer passwords in the private .env, then run:

```powershell
npm run seed:admin --prefix server
npm run seed:submission --prefix server
```

Do not re-seed or reset the existing Task 1 database.

## Task 1 Functionality

- User registration, authentication and role-based authorization.
- Administrator management of organizer and judge accounts.
- Festival date configuration and manually controlled festival clock.
- Event creation, editing, publication and management.
- Workshop and competition catalog.
- Event search, filtering, sorting and pagination.
- Upcoming, Open and Closed registration states.
- Participant profile management.
- Role-specific dashboards and responsive navigation.

## Task 2 Functionality

- Catalog and Event Details show capacity, occupancy, vacancies, queue size and signed-in participant status. Individual workshop entries and competition entries with an accepted roster of 2–4 are supported.
- Participant Dashboard shows the five-entry allowance, waiting count and unread count.
- My Entries retains original entry ID, roster, captain, timestamps, status and history.
- My Teams supports forming teams, inviting by email, accepting, declining, revoking, leaving and transferring captaincy.
- Invitations keeps sent and received invitation history.
- Notices supports persistent read and unread states.
- Manage Events → View Entries shows an owner's event occupancy, ordered claims, full original rosters and all blocked members. Owner withdrawal requires a reason.
- The festival clock controls registration and expiry in Pakistan time.
- Confirmations and waiting claims lock rosters. Withdrawn and expired waiting claims unlock them. Confirmed entries continue counting after closing.
- All registration mutations and clock advances share the same MongoDB transaction lock.
- Queue order is B → A → C, followed by submission sequence, including submissions within the same minute.
- Withdrawal settles open events in ascending textual event-code order without displacing confirmations.
- Unique database indexes protect active entries and memberships.
- Authorization and validation occur on the server.
- New pages are directly accessible and responsive.
- Notifications are stored in-app, not emailed.

## Testing and Verification

The application has undergone the following verification:

- 33 automated tests passed.
- Local functional testing completed.
- Production build successful.
- Live HTTPS deployment verified.
- Mobile navigation verified.
- Workshop and competition registration verified.
- Team creation and invitation management verified.
- Entry withdrawal and participant notices verified.

See `TASK2-VERIFICATION.md` for detailed functional tests.

Automated tests execute against **only** a disposable `festival_test` database. Never point TEST_MONGODB_URI to your actual festival database.

```powershell
$env:TEST_MONGODB_URI = 'YOUR_TEST_DATABASE_URI'
npm test --prefix server
npm run build --prefix client
```

## Prepare Submission

Register a dedicated participant using the website, or add TASK2_PARTICIPANT_* values to your private .env and run:

```powershell
npm run prepare:task2 --prefix server
```

The script checks for at least one open workshop, one open competition, an administrator and two organizers. It creates or verifies the dedicated participant without overwriting existing data.

Keep the festival clock where both event formats are open. If the existing festival has ended, do not move the clock backwards. Use a separate fresh database with seed data instead.

## Deployment

The root `vercel.json` builds the React frontend and routes `/api` to `api/index.js` on the same HTTPS origin. Keep the root directory as the repository root, not client or server. The API uses the existing Atlas replica set.

1. Back up the existing project and database. When updating the project, preserve `.git`, private .env files and existing database records.
2. Configure the following production environment variables in Vercel:
   - MONGODB_URI
   - JWT_SECRET
   - JWT_EXPIRES_IN
   - NODE_ENV=production
   - CLIENT_ORIGIN
3. Set CLIENT_ORIGIN to the exact HTTPS deployment origin without a trailing slash. Keep VITE_API_URL unset for the same-origin API.
4. Check `git status`, `git ls-files` and `git check-ignore server/.env` before committing.
5. Commit and push changes to the main branch.
6. Verify a successful Vercel production deployment of the same commit.
7. Test the live website without advancing the festival clock to the final closing time.

## Security

- Password hashing and JWT-based authentication.
- HttpOnly authentication cookies.
- Role-based authorization and event ownership validation.
- Server-side input validation.
- Environment variables for sensitive configuration.
- MongoDB transactions for safe registration operations.

Private environment files, database credentials and testing passwords must not be committed to GitHub.

If credentials were placed in an earlier commit, removing them from this README does not remove them from Git history. Rotate exposed credentials, revoke old sessions and share only the updated credentials privately.

## Project Structure

```text
TechFest/
├── client/                  React + Vite frontend
├── server/                  Express + Mongoose backend
├── api/                     Vercel serverless entry point
├── vercel.json              Deployment configuration
├── README.md                Project documentation
├── IMPLEMENTATION-REPORT.md Implementation details
└── TASK2-VERIFICATION.md    Testing documentation
```

## Project Status

Task 1 and Task 2 have been implemented, tested and successfully deployed on Vercel.

The application is ready for evaluation.

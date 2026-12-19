# TechFest — University Technology Festival

TechFest is a complete MERN stack application developed for CSC336 Tasks 1, 2 and 3. It provides a centralized platform for managing a three-day university technology festival, including event registration, team management, scheduling, finance, attendance, judging, rankings and appeals.

## Assessment Access

The following dedicated accounts are available for evaluating the application's role-based functionality.

| Role | Email | Password |
|---|---|---|
| Administrator | admin@example.com | admin12345!|
| Organizer A | organizer.a@example.com |OrganizerAPassword123!  |
| Organizer B | organizer.b@example.com | OrganizerBPassword123!  |
| Participant 1 | participant1.@gmail.com | Participant123! |
| Participant 2 | participant2.@gmail.com | Participant123! |
| Judge | judge@example.com | Judge123!|
| Judge 2 | judge3@example.com| Judge123! |
| Judge 4 |judge4@example.com | Judge123!|


All seven assessment accounts have been tested successfully. Login credentials are shared privately with the evaluator.

## Live Deployment

| Resource | Link |
|---|---|
| Live Website | https://techfest-gamma-blond.vercel.app |
| API Base URL | https://techfest-gamma-blond.vercel.app/api |
| API Health Check | https://techfest-gamma-blond.vercel.app/api/health |
| GitHub Repository | https://github.com/marwakhan-sa/TechFest |
| Deployment Platform | Vercel |
| Database | MongoDB Atlas |
| Branch | main |

## Technology Stack

- **Frontend:** React.js, Vite, React Router, Axios
- **Backend:** Node.js, Express.js
- **Database:** MongoDB Atlas, Mongoose
- **Authentication:** JWT, HttpOnly cookies, bcrypt
- **Authorization:** Role-Based Access Control (RBAC)
- **Deployment:** Vercel
- **Version Control:** Git and GitHub

## Implemented Features

### Task 1 — Authentication and Festival Management

- User registration, login and logout.
- Secure authentication and session management.
- Role-based access control.
- Participant profile management.
- Administrator user management.
- Organizer event creation and management.
- Event publication and registration policies.
- Festival dates and simulated festival clock.
- Public event catalog with search, filters, sorting and pagination.

### Task 2 — Registration and Team Management

- Individual workshop registration.
- Team-based competition registration.
- Team creation and captain management.
- Team invitations, acceptance, rejection and revocation.
- Registration capacity and vacancy management.
- Priority-based waiting lists and automatic promotions.
- Participant registration allowance enforcement.
- Registration withdrawal and history.
- Persistent participant notifications.
- Automatic registration closure.

### Task 3 — Program, Finance, Attendance and Results

- Three-day public festival program.
- Venue management and session allocation.
- Venue, participant and judge scheduling conflict detection.
- Participant schedules.
- Automatic invoice generation.
- Early registration discounts.
- Simulated payments and administrative verification.
- Refund entitlement and installment management.
- Financial statements and administrative reports.
- Attendance recording and finalization.
- Three-judge competition evaluations.
- Weighted scoring and automatic rankings.
- Immutable, versioned competition results.
- Participant appeals and administrative rulings.
- Event cancellation and refund processing.
- Administrative audit history.

## Role-Based Navigation

| Role | Available Features |
|---|---|
| Public | Home, Events, Event Details, Festival Program and Competition Results |
| Participant | Dashboard, My Profile, Registrations, Teams, Invitations, Notifications, My Schedule, My Statements and My Results & Appeals |
| Organizer | Dashboard, Manage Events, View Entries, Program & Attendance and Competition Results |
| Administrator | Dashboard, Users, Festival Settings, Venues, Finance, Cancellations, Appeals and Audit |
| Judge | Dashboard, Assigned Competitions, Private Evaluation Drafts and Submitted Evaluations |

## Festival Configuration

- **Festival Duration:** Three consecutive days
- **Festival Dates:** 7–9 January 2027
- **Current Festival Clock:** 30 December 2026, 12:05 PKT
- **Time Zone:** Asia/Karachi
- **Currency:** PKR
- **Maximum Confirmed Registrations:** Five per participant
- **Competition Team Size:** Two to four participants
- **Judges per Scheduled Competition:** Three
- **Early Registration Discount:** 20%
- **Voluntary Withdrawal Refund:** 90% of verified payments

All festival operations follow the stored festival clock rather than the device's current time. Payments and refunds are simulated; no real banking or payment gateway integration is included.

## Run Locally

### Prerequisites

- Node.js 22 or higher
- npm
- MongoDB Atlas or a local MongoDB replica set
- Git
- VS Code or another code editor

A standalone MongoDB instance does not support the transactions required by this application.

### 1. Clone the Repository

```bash
git clone https://github.com/marwakhan-sa/TechFest.git
cd TechFest
```

Repository access is required because the repository is private.

### 2. Install Dependencies

```bash
npm ci --prefix server
npm ci --prefix client
```

### 3. Configure Environment Variables

Create a `server/.env` file using `server/.env.example` as a reference.

```env
MONGODB_URI=YOUR_MONGODB_CONNECTION_STRING
JWT_SECRET=YOUR_SECRET_KEY
JWT_EXPIRES_IN=7d
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
```

Keep all environment variables and sensitive information private.

### 4. Start the Backend

```bash
npm run dev --prefix server
```

### 5. Start the Frontend

Open another terminal and run:

```bash
npm run dev --prefix client
```

Open the application at http://localhost:5173.

### Database Initialization

For a new, empty database only, run:

```bash
npm run seed:admin --prefix server
npm run seed:submission --prefix server
```

Do not reseed or reset the existing production database.

## Assessment Preparation

The deployed application already contains assessment accounts, festival events, venues, scheduled sessions, registration records, financial transactions, attendance records, competition evaluations, published rankings and appeal history.

If additional assessment accounts need to be prepared, configure the relevant variables in the private `server/.env` file and run:

```bash
npm run prepare:task3 --prefix server
```

Optional program preparation:

```bash
npm run prepare:task3 --prefix server -- --program
```

The preparation script preserves existing users and allocations, creates missing dedicated assessment accounts and backfills invoices. Optional program preparation allocates eligible unscheduled events into nonconflicting sessions.

These commands are not required for evaluating the existing deployed application.

## Competition Scoring

Each eligible competition team is evaluated by three assigned judges using the following criteria:

| Criterion | Weight |
|---|---:|
| Design | 35% |
| Execution | 45% |
| Impact | 20% |
| Total | 100% |

Each criterion is scored from 0 to 100.

The final score is calculated using the average score for each criterion and its corresponding weight.

Published rankings are preserved as immutable versions. Accepted appeals generate updated ranking versions without modifying the original judge submissions or previous published results.

## Security Features

- Password hashing using bcrypt.
- JWT-based authentication.
- HttpOnly authentication cookies.
- Secure cookies in production.
- Server-side session revocation.
- Role-based and ownership-based authorization.
- Server-side input validation.
- Authentication rate limiting.
- Helmet security middleware.
- CORS and request origin validation.
- MongoDB transactions for concurrent operations.
- Duplicate transaction prevention.
- Stale operation detection.
- Administrative audit records.
- Private environment variable configuration.

## Testing and Verification

| Testing Category | Result |
|---|---|
| Automated Tests | 42/42 Passed |
| Browser Workflow Tests | 9/9 Passed |
| Local Functional Testing | Passed |
| Production Build | Successful |
| Live Website Testing | Passed |
| API Health Check | Passed |
| Mobile Responsiveness | Verified |
| Assessment Account Testing | Passed |

Automated tests use a separate disposable MongoDB replica-set database named `festival_test`.

To run the tests in PowerShell:

```powershell
$env:TEST_MONGODB_URI = 'YOUR_PRIVATE_TEST_DATABASE_URI'
npm test --prefix server
Remove-Item Env:TEST_MONGODB_URI
```

To verify the production build:

```bash
npm run build --prefix client
```

Never run destructive tests against the production database.

## API Documentation

The application provides RESTful API endpoints for authentication, users, festival settings, events, registrations, teams, notifications, scheduling, finance, attendance, judging, rankings, appeals and audit history.

Detailed API documentation is available in [API.md](API.md).

## Deployment

The application is deployed on Vercel using the existing private GitHub repository and MongoDB Atlas database.

The root `vercel.json` configuration builds the React frontend and routes `/api/*` requests to the Express serverless function located at `api/index.js`.

Production environment variables are configured privately in Vercel:

- `MONGODB_URI`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `NODE_ENV=production`
- `CLIENT_ORIGIN`

The frontend uses the same-origin `/api` endpoint.

## Project Structure

```text
TechFest/
├── api/
│   └── index.js
├── client/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── scripts/
│   ├── tests/
│   ├── app.js
│   ├── server.js
│   ├── .env.example
│   └── package.json
├── API.md
├── IMPLEMENTATION-REPORT.md
├── TASK2-VERIFICATION.md
├── TASK3-CHANGES.md
├── TASK3-VERIFICATION.md
├── README.md
├── .gitignore
└── vercel.json
```

## Additional Documentation

| File | Description |
|---|---|
| API.md | REST API documentation |
| IMPLEMENTATION-REPORT.md | Application implementation details |
| TASK2-VERIFICATION.md | Task 2 requirements and verification |
| TASK3-CHANGES.md | Task 3 implementation changes |
| TASK3-VERIFICATION.md | Task 3 requirements mapping and verification workflow |

## Project Status

All three CSC336 tasks have been implemented, tested and deployed successfully. The application is ready for final assessment.

## Developer

**Marwa Sajjad**

Software Engineering

CSC336 — University Technology Festival Management System

GitHub: https://github.com/marwakhan-sa
# TechFest – University Technology Festival Management System

A full-stack MERN application designed to manage a three-day university technology festival, including event management, participant accounts and role-based access.

## Live Deployment

- **Website:** https://techfest-gamma-blond.vercel.app
- **GitHub:** https://github.com/marwakhan-sa/TechFest
- **Hosting:** Vercel (Frontend and Backend)
- **Database:** MongoDB Atlas

## Testing Credentials

The following accounts are provided for instructor evaluation.

| Role | Email | Password |
|---|---|---|
| Administrator | admin@example.com | admin12345! |
| Organizer A | organizer.a@example.com | OrganizerAPassword123! |
| Organizer B | organizer.b@example.com | OrganizerBPassword123! |
| Judge | judge@example.com | Judge123! |
| Participant | 
testparticipant1@gmail.com | Test12345! |

## Technology Stack

- Frontend: React.js, Vite, React Router
- Backend: Node.js, Express.js
- Database: MongoDB Atlas, Mongoose
- Authentication: JWT, bcrypt, HttpOnly cookies
- Deployment: Vercel

## Key Features

- Participant registration and authentication.
- Role-based access for administrators, organizers, judges and participants.
- Festival configuration and manually controlled PKT clock.
- Workshop and competition management.
- Event creation, editing, publication and unpublication.
- Draft, Upcoming, Open and Closed event states.
- Event searching, filtering, sorting and pagination (6 events per page).
- Workshop overlap validation.
- Participant profile management.
- Secure authentication and session management.

## Application Views

| View | Route |
|---|---|
| Home | `/` |
| Events | `/events` |
| Event Details | `/events/:code` |
| Sign In | `/signin` |
| Register | `/register` |
| Participant Dashboard | `/participant/dashboard` |
| My Profile | `/participant/profile` |
| Organizer Dashboard | `/organizer/dashboard` |
| Manage Events | `/organizer/events` |
| Admin Dashboard | `/admin/dashboard` |
| Users | `/admin/users` |
| Judge Account (Auxiliary) | `/judge/dashboard` |

## Festival Configuration

- Festival dates: 7–9 January 2027
- Festival clock at verification: 30 December 2026, 12:00 PKT
- Published events: 7
- Upcoming events: 2
- Open events: 3
- Closed events: 2

## Local Installation

Requirements: Node.js 24, npm and MongoDB Atlas or a local MongoDB replica set.

Clone the repository:

```bash
git clone https://github.com/marwakhan-sa/TechFest.git
cd TechFest
```

Configure `server/.env` using `server/.env.example`.

Start the backend:

```bash
cd server
npm ci
npm run dev
```

Start the frontend in a separate terminal:

```bash
cd client
npm ci
npm run dev
```

Open http://localhost:5173.

## Environment Variables

Configure the following variables privately:

```env
NODE_ENV=production
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=3d
CLIENT_ORIGIN=https://techfest-gamma-blond.vercel.app
```

## Testing and Verification

The following features were manually tested successfully:

- Participant registration and login.
- Administrator, organizer and judge login.
- Role-based access control.
- Festival and event management.
- Event searching, filtering, sorting and pagination.
- Session persistence after refreshing.
- Sign-out and protected routes.
- Live website access in an incognito window.
- MongoDB Atlas connectivity.
- Full-stack Vercel deployment.

## Project Structure

```text
TechFest/
├── client/
│   └── src/
│       ├── components/
│       ├── pages/
│       └── services/
├── server/
│   ├── config/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── scripts/
│   └── tests/
└── README.md
```

## Security

The application uses password hashing, JWT authentication, HttpOnly cookies, server-side authorization, input validation and protected API routes.

Database credentials and JWT secrets are stored in environment variables and are not committed to GitHub.

## Project Status

Development, manual testing and live deployment completed.

Developed as a university web development project.

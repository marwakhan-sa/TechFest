# TechFest API operations

Base path: `/api` on the same HTTPS origin as the React app; in local development Vite proxies to Express. JSON request/response. Authentication uses the HTTP-only session cookie from sign-in. Protected requests require the appropriate role; ownership and original-roster checks are enforced server-side. Errors return `{message, fields?}` with 400 invalid input, 401 missing session, 403 forbidden, 404 missing record, 409 rejected state/conflict, or 500/503 server/database error. Dates use `YYYY-MM-DD` and clock controls use `YYYY-MM-DDTHH:mm` PKT. IDs are returned by list/create operations.

For retry-safe Task 3 writes, supply a unique `requestId` (or `transactionId`) and repeat the exact method, resource and payload after a lost response. The stored outcome is returned once; reuse of that ID for a different actor, action, target or payload is rejected. Refund installments specifically require `transactionId`. Every financial/registration/allocation write is serialized using a transaction on the festival singleton, with unique indexes as additional guards. The API never accepts a client-provided ranking, invoice amount due, allowance, eligibility, actor or festival timestamp as authoritative.

## Public and account operations (Tasks 1 and 2 retained)

| Method and path | Purpose / request |
|---|---|
| GET /health | API health |
| GET /festival, /home | Festival configuration, stored clock, deadline list |
| GET /events | search, format, state, sort, page |
| GET /events/:code | Event, session, remaining places, queue and participant status |
| POST /auth/register | name, email, password, university, academicDivision |
| POST /auth/login | email, password |
| POST /auth/logout; GET /auth/me | End session; restore account identity |
| GET /participant/dashboard, /participant/profile | Participant data |
| PUT /participant/profile | name and university only |
| GET /participant/registration | Entries, teams, invitations, notices, quota |
| POST /participant/teams | eventCode, name |
| POST /participant/teams/:id/invitations | email |
| PATCH /participant/invitations/:id/accept, /decline, /revoke | Invitation action |
| PATCH /participant/teams/:id/leave, /transfer | transfer requires memberId |
| POST /participant/events/:code/entries | teamId for competition; optional requestId |
| PATCH /entries/:id/withdraw | participant/captain or owner, owner requires reason; optional requestId |
| PATCH /participant/notices/:id/read | Mark notice read |
| GET /organizer/dashboard, /organizer/events | Own event counts/list; search |
| POST /organizer/events | code, title, description, format, capacity, fee, openingTime, closingTime |
| PUT /organizer/events/:code | Editable fields |
| PATCH /organizer/events/:code/publish, /unpublish | Publication actions |
| GET /organizer/events/:code/entries | Own event entries, queue order and blockers |
| GET /admin/dashboard | Festival-wide totals |
| PUT /admin/festival | title, firstDate, initial clock |
| PATCH /admin/festival/clock | clock, optional requestId |
| GET /admin/users | search, role |
| POST /admin/users | name, email, password, role organizer/judge |

## Task 3 operations

| Method/path | Access | Payload / response |
|---|---|---|
| GET /program | Public | Optional day and venue; scheduled, unscheduled, canceled, venue choices |
| GET /results | Public | event, version; competition options and immutable published ranking |
| GET /participant/schedule | Participant | Confirmed timed sessions, waiting, unscheduled, history |
| GET /participant/statements | Original roster member | Invoices, payments and refunds |
| POST /participant/statements/:id/pay | Recorded payer only | reference, amount (full balance), requestId |
| GET /participant/results | Participant | Eligibility/exclusion reason, ranking, appeal status and deadline |
| POST /participant/results/:id/appeal | Recorded ranked captain | criterion (Design/Execution/Impact), grounds, requestId |
| GET /organizer/events/:code/program | Owner | Current version, allocation, venues, judge choices, attendance and progress |
| PUT /organizer/events/:code/allocation | Owner | venueCode, day, start, end, judgeIds (3 judge IDs for competition, [] for workshop), version (0 initially), requestId |
| POST /organizer/events/:code/attendance/open | Owner | requestId |
| PUT /organizer/events/:code/attendance | Owner | decisions: array of {entryId,userId,decision:Present/Absent}, requestId |
| POST /organizer/events/:code/attendance/finalize | Owner | requestId |
| GET /organizer/events/:code/results | Owner | Eligibility and counts (not private scores), published result |
| POST /organizer/events/:code/results/publish | Owner | requestId |
| GET /judge/dashboard | Judge | Assigned active competitions and own submission progress |
| GET /judge/competitions/:code | Assigned judge | Session, eligible teams, own drafts and submitted versions |
| PUT /judge/competitions/:code/teams/:id/draft | Assigned judge | scores (partial criterion map allowed), requestId |
| POST /judge/competitions/:code/teams/:id/submit | Assigned judge | scores {Design,Execution,Impact}, integer 0–100, requestId |
| GET /admin/program | Admin | Venues, published events, current allocation, attendance status |
| POST /admin/venues | Admin | code, name, seats positive integer; requestId |
| PUT /admin/venues/:code | Admin | name, seats positive integer; requestId |
| POST /admin/events/:code/cancel | Admin | reason, requestId |
| GET /admin/finance | Admin | organizer ID, event code, search (entry ID or reference) jointly; statements and totals |
| PATCH /admin/payments/:id | Admin | decision Verified/Rejected, reason required on rejection, requestId |
| POST /admin/statements/:id/refund | Admin | amount (installment), transactionId (unique) |
| GET /admin/appeals | Admin | Filed and current ranking versions, disputed average, decisions |
| PATCH /admin/appeals/:id | Admin | decision Accepted/Rejected, reason, current version, certifiedScore if accepted, requestId |
| GET /admin/audit | Admin | event, action, actor ID, page; actor/time and before/after records |

### Outcome and privacy rules

- Published events can remain unscheduled. Existing allocations are versioned, cannot be removed except cancellation, and reject overlapping venue/participant/judge commitments. A full event accepts valid waiting claims even when blocked; queue promotions check allowance and schedule in ascending event-code order.
- Invoices are created at confirmation, not initial waiting submission; old entries are backfilled idempotently. References are trimmed and case-insensitive for all statuses. Refunds never exceed entitlement; cancellation brings entitlement to the entire verified amount, less refund installments.
- Attendance freezes allocation and confirmed roster; only fully settled members may be present. Final eligibility requires captain plus rounded-up 75% headcount. Judge submissions stay private until publication; public ranking does not reveal private roster. Result version history is immutable, and appeals have a single 24-festival-hour window from first publication.
- Cancellation never deletes historical event, entry, invoice, payment, invitation, ranking or audit records. It removes active schedule/assignments, withdraws active entries and settles other open queues.

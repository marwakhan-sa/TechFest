# Task 2 verification checklist

Use a **separate test database** for destructive tests or any clock advance that could close the production submission. In the production database only perform a smoke test, and leave one workshop and one competition open.

## Participant
- [ ] Sign in; open dashboard and confirm clock, confirmed/remaining allowance, waiting and unread counts.
- [ ] Events → open workshop. Check availability and current personal status. Request a place; duplicate request must not create another active entry.
- [ ] Fill a small-capacity event; the next request joins the queue. Full does not mean closed.
- [ ] Use A, B, C and two same-division users to test B before A before C and FIFO even at one stored minute.
- [ ] Confirm five entries across events (including closed registrations). A sixth available request must fail; a full event may still accept a waiting request.
- [ ] View My Entries: ID, original roster, recorded captain, event code, submission and actual confirmation timestamps, current status.
- [ ] Sign out/in, refresh: status, counts and history survive.

## Teams / invitations
- [ ] In open competition, form team; captain is accepted member #1. No second team in same competition; another competition is allowed.
- [ ] Invite registered participant by email. No duplicate pending invite; unauthorized sender/recipient actions fail. Invite itself does not reserve an event place.
- [ ] On recipient account accept, decline, or observe revocation; check notices to appropriate recipients. Pending invites in other teams for same competition expire on joining/forming.
- [ ] See accepted roster and captain and pending invites. Accept up to four members; fifth must not be accepted.
- [ ] Test a single-member team cannot enter. Captain can enter all 2–4 accepted members; noncaptain cannot. Confirmation counts once for every member but one event place.
- [ ] Both waiting and confirmed roster/captaincy are locked, outstanding invites expire. Duplicate entry rejected; locked membership changes rejected.
- [ ] Withdraw active entry as original captain; team unlocks. Transfer captaincy to an accepted member, then former captain can leave. Only during open registration.
- [ ] Invitation history distinguishes sent/received, retains sender, recipient, team, code, timestamps and outcomes.

## Organizer / queue
- [ ] View Entries on own event: capacity, occupancy, vacancies, queue count, ranked claims, roster, all blockers with counts. Another organizer cannot access it even via direct URL.
- [ ] Owner withdrawal requires reason; participant/captain authorized withdrawal works before closing. After withdrawal queue promotes eligible claims, skips blocked claims without changing their positions, keeps ID/submission time and records promotion time.
- [ ] Free an allowance across several vacant open events: lowest textual code settles first; never displace confirmation. Waiting withdrawal does not release a place/allowance, repeated withdrawal generates no added notices.
- [ ] Simultaneous capacity requests and quota requests cannot exceed capacity/allowance. Automated tests exercise concurrency; two browsers can independently exercise last-place requests.

## Clock, notices, deployment
- [ ] Advance administrator clock over several closings in test DB; waiting entries/invitations expire at respective closing times, waiting teams unlock, confirmations stand and count. Closed actions fail.
- [ ] Read notice for confirmation, waiting, promotion, withdrawal (reason), expiry, invitation, acceptance/decline and revocation. One per intended recipient/action; invalid/repeated actions produce none.
- [ ] Mark one as read; reload and re-sign-in; count stays correct.
- [ ] Mobile nav, direct links and refresh for each participant and organizer view. Judge has no organizer/admin rights.
- [ ] Task 1 search/filter/sort/pagination, configuration, publication overlap, role access and profiles still work.
- [ ] HTTPS production deploy from GitHub main, verify deployed commit. Run prepare:task2 with private participant credentials. Keep a workshop and competition open. Privately submit URLs, commit ID and four dedicated accounts.

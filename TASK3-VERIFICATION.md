# Final Task 3 verification — CSC336 P03

This upgrade implements the uploaded final-task specification on top of the previous Task 1 and 2 application. The following table traces each substantive paragraph in document order.

| Requirement | Implementation / location |
|---|---|
| Public three-day program, day and venue filter, event links and remaining places, unscheduled still registerable | Program, Event Details, catalog; programService and registrationService |
| Participant time-ordered confirmed sessions, waiting, unscheduled separate | My Schedule |
| One invoice, legacy backfill, actual confirmation strictly before midpoint, 20% discount, half-up | financeService.ensureInvoice/backfill/invoiceAmounts |
| Unique venue code, name and positive seats; advertised workshop capacity or 4× competition capacity; safe reductions | Admin Venues and saveVenue, event-edit seat validation |
| One venue/day, 09:00–18:00 half-hour boundaries, positive duration, back-to-back allowed, no venue/participant/judge overlap | Organizer Program & Attendance, allocate and blocks |
| Recorded captain/entrant full simulated payment; free invoice settled; all roster members see statement after withdrawal | My Statements and server payment/statement checks |
| Move conflicts identify affected own records and other event codes, preserve original; notices on first/moved allocation | allocate, transaction, notices |
| Competing allocations serialize and version checks reject stale changes; retrieve current | allocation version, database transaction lock, Refresh Current Allocation |
| One member conflict blocks immediate confirmation, not full-event queue; eligible claims settled code order, B/A/C FIFO, allowance five | registrationService.submit/settle, program.blocks |
| Admin verify/reject with reason; one pending; normalized references never reused including after rejection | Admin Finance, payment indexes and decision logic |
| After closing, attendance open freezes session and roster; present only settled; all decisions and final immutable | Organizer Attendance |
| Voluntary 90% half-up, owner 100%; void balance/pending; re-entry new invoice | financeService.voidInvoice and earlier withdrawal rules |
| Three distinct selected judges, assigned-only view, assignments freeze first submission; workshops attendance only | Organizer allocation, Judge Dashboard, judge authorization |
| Admin cancellation before attendance, release venue/judges/entries, expire pending invitations, retain public record, settle elsewhere | Admin Cancellations |
| Cancel all verified amounts refundable even earlier withdrawal, subtract paid installments; distinct refund IDs and bound | financeService.voidInvoice and refund |
| Eligibility captain present and ceil(75% roster), excluded reason; private judge drafts only eligible after final | finalizeAttendance, My Results, Judge Competition |
| Irreversible cancellation; void pending; notify affected entrant and changed refunds; distinguish Verified from Voided | cancel, finance statement and audit |
| Concurrent decisions, operation IDs, exact retries, no duplicate financial/notice/allocation effect | policyWrite, mutate, unique indexes, request-ID client helper |
| 0–100 whole Design/Execution/Impact; complete submission, own revisions/private drafts, preserve each submitted version/author/time | resultsService.evaluate |
| Statements with all totals, admin search by reference/entry ID, joint organizer/event reporting with counts and net receipts | Admin Finance, My Statements |
| Three judge current averages, weighted 35/45/20, unrounded sort + Impact + original sequence, consecutive rank, two decimals half-up | resultsService.rankRows |
| Owner publish all eligible 3/3 and at least one, lock, immutable first ranking, notices, public competition/version selector and member results | resultsService.publish, Public/My Results |
| Captain challenge one criterion per competition with grounds, exact exclusive 24 hours from first publication, timely appeals actionable after | fileAppeal, My Results |
| Admin ruling once with reason, stale-version rejection, distinct certified integer, immutable versions, rejection unchanged; notices | resultsService.rule, Admin Appeals |
| Audit event/action/actor/time/before-after incl System; frontend/backend role enforcement and refresh consistency | Admin Audit, server transaction services, existing auth |
| Final HTTPS deploy and main commit plus private access incl three judges, API docs and no credentials in GitHub | README and API.md; **deployment and private submission must be completed by the repository owner** |

## Manual tests — do these on a separate disposable festival database

Use existing Task 1/2 tests first. Do not move the live submission clock merely to test irreversible transitions. Use two organizers, three judges, several participant accounts in divisions A/B/C, at least one paid workshop, one free workshop, and two competitions. Use event opening and closing times strictly before the festival.

1. **Public:** visit Program signed out. Filter both day and venue; inspect scheduled and unscheduled events, remaining places, event links and registration state. Refresh.
2. **Venues:** admin creates a venue. Workshop advertised 24 seats needs ≥24 seats; competition capacity 16 needs ≥64. Try a too-small allocation and an invalid half-hour boundary. Try reducing the seats after allocation.
3. **Concurrent sessions:** organizer A and B choose same venue/day/time in separate browsers. Submit both; only one succeeds. Adjacent sessions allowed. Open same session in two tabs, save a move in one, then save an obsolete version in the other; refresh current version. Confirm participants receive allocation/move notices and rejection leaves original untouched.
4. **Schedule conflicts:** confirm a participant in one session, then try another overlapping available event: reject. Fill the latter event; conflicted participant can wait. Withdraw a confirmed entrant: blocked claim remains queued, with event conflict shown to owner. Move the first session so it no longer conflicts: the eligible waiting claim promotes with original ID/time, invoice based on new confirmation time. Check quota and B/A/C priority.
5. **Invoice/payment:** use a registration window with known midpoint and fee. Confirm before midpoint (discount) and exactly at midpoint (no discount). A pre-upgrade confirmation also gets its invoice. All team members see invoice; only captain can pay. Submit, reject reason required, try same reference in another case/whitespace, submit fresh reference, verify. Free charge is settled. Duplicate actions or simultaneous admin decisions must not double verified receipts.
6. **Refund/cancel:** withdraw paid entry voluntarily (90% half-up) or by organizer (100%). Verify pending payment voided, balance zero, new entry gets new statement. Record partial refunds, retry exact transaction ID, and attempt same ID with different amount or excessive refund. Cancel that event, confirm previously withdrawn entitlement increases to full verified amount less amounts paid; active entries withdrawn and pending references Voided. Public event Canceled, no schedule; cannot reopen. Check eligible waiting claims elsewhere promoted.
7. **Attendance:** schedule and close registration using administrator clock. Open attendance. Attempt a move/cancel: reject. Try marking unpaid confirmed member Present: reject. Mark every member Present/Absent, save then finalize. Revisions fail. For competition roster of four, captain plus two others qualifies (3/4); absent captain or only two present excluded (reason shown). Workshop has no scoring.
8. **Judging:** assigned judge dashboard sees only assignments, no other judge private drafts. Try unauthorized direct URLs and invalid/missing scores. Submit three criteria, save unfinished draft; prior submission remains current. Revise complete submission; previous version retained. Try changing assigned judge after first submission: reject.
9. **Publication:** owner attempts before all three evaluations per eligible team, then completes all 3/3 and publishes. Verify 35%/45%/20% weighted average, exact tie-breaks and 2-decimal display; excluded team unranked. Judge editing locked. Public result version 1, participant criterion/rank/score and notices.
10. **Appeals:** captain files Design/Execution/Impact with grounds; other member cannot. Second appeal rejected. Advance clock to exactly 24 hours from first publication and try an unfiled ranked captain: reject. Timely pending appeals remain actionable. Accept different certified score; version 2 all teams reranked, version 1 unchanged. Attempt ruling on another appeal with stale version: reject and refresh. Reject with reason, no new version. Check notifications of changed rank/score and appellant.
11. **Audit/report:** jointly filter organizer and event. Search entry ID and normalized payment reference; compare all invoice history and totals. Filter Audit by event/action/actor and expand before/after. Automated promotions/invoices/expiry use System.
12. **Access and refresh:** each role signs in, sees matching destinations, direct URL access is guarded, sign-out ends access and responsive nav works at 390px width. Independent browser sessions agree after refresh.

## Automated verification

`npm test --prefix server` runs all Task 1, Task 2 and Task 3 tests against an isolated MongoDB replica-set database named festival_test. Task 3 integration tests include real concurrent allocation, payment/refund retry, invoice backfill, attendance, eligibility, private submissions, versioned ranking and appeal decisions. `npm run build --prefix client` verifies the production React build. Browser verification is listed in the final implementation report.

## Important interpretation and deployment notes

- Normal withdrawal remains subject to Task 2's before-registration-close rule; administrator cancellation is separately allowed until attendance opens. The final document does not explicitly change the Task 2 withdrawal cutoff.
- Registration closes before the festival; attendance can open any time after closing on the stored festival clock as stated, not necessarily at the scheduled session start. No implicit clock advances.
- Notifications are persistent in-app notices, not real emails or bank transactions.
- The allocation editor saves venue/time and the three competition judges together. Changing only judges is allowed until the first submitted evaluation, even if attendance has opened, but the session/venue/roster are frozen after attendance opens.
- Existing production data is preserved. The implementation and tests do not deploy or modify your live Atlas/GitHub/Vercel project; follow the README to deploy and submit.

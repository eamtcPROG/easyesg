/**
 * The entitlement a seat is counted against (task 54.2; `architecture.md` §4.6, §12.5.6's task-54.2 row (2)).
 *
 * **A ceiling whose count is the core's**: both gates — `IssueInvitation` and `AcceptInvitation` — and S-16's read
 * count members and pending invitations, lapsed ones included (`seat.queries.ts`), and pass the count as
 * `EntitlementQuery.held`. The plan's ceiling is the port's; what a seat *is* stays here.
 */
export const SEAT_ENTITLEMENT_KEY = 'org.seats.max';

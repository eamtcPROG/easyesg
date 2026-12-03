import type { RequiredEntitlement } from '@api/app/constants/entitlement.constants';
import {
  BOARD_ENTITLEMENT_KEY,
  BOARD_EXPORT_ENTITLEMENT_KEY,
} from '@api/modules/core/advisor/constants/advisor.constants';
import { ENTITIES_ENTITLEMENT_KEY } from '@api/modules/core/entity/constants/entitlement.constants';
import { REPORTS_ENTITLEMENT_KEY } from '@api/modules/core/disclosure/constants/entitlement.constants';
import { EXPORT_ENTITLEMENT_KEYS } from '@api/modules/core/export/constants/entitlement.constants';
import { SEAT_ENTITLEMENT_KEY } from '@api/modules/identity/access/constants/seat.constants';

/**
 * **Every action that consumes an entitlement, enumerated** (task 54.2; FR-100 behaviour 3, `architecture.md`
 * §12.5.6's task-54.2 row (3)). Enumerating them is the deliverable: a check added wherever someone noticed is how a
 * plan limit becomes advisory, and this list is what a reviewer reads instead of every controller.
 *
 * **Two halves, because two kinds of seam exist.** The routes carry `@RequiresEntitlement`, and
 * `entitlement-seams.spec.ts` holds `ROUTE_SEAMS` equal to the decorated surface `computeEntitlements` reads — a key
 * added, changed or removed at a route, with this list unchanged, fails it. The seat gates ask the port from their
 * use cases, because their count is the core's and the acceptance's organization is not the session's; no decorator
 * marks them, so `USE_CASE_SEAMS` is their record, and each gate's own spec pins the key it asks with.
 *
 * **What is not here is not a seam**, by the same row: organization creation (182/13), the manual reminder, the prior
 * period's read (182/67), and every read but the advisor board's two (FR-202; task 118). Task 62.2's capture emits at these same seams — one list, two consumers.
 *
 * In `testing/` with the route table, for its reason: it describes the surface for the gates and has no runtime
 * caller.
 */
export const ROUTE_SEAMS: Readonly<Record<string, RequiredEntitlement>> = {
  'GET /advisor/board': BOARD_ENTITLEMENT_KEY,
  'GET /advisor/board/export': BOARD_EXPORT_ENTITLEMENT_KEY,
  'POST /entities': ENTITIES_ENTITLEMENT_KEY,
  'POST /reports': REPORTS_ENTITLEMENT_KEY,
  'POST /reports/:id/exports': { byBody: 'format', keys: EXPORT_ENTITLEMENT_KEYS },
};

export const USE_CASE_SEAMS: Readonly<Record<string, string>> = {
  'POST /invitations — IssueInvitation, after its insert': SEAT_ENTITLEMENT_KEY,
  'POST /invitations/acceptance — AcceptInvitation, after its grant': SEAT_ENTITLEMENT_KEY,
};

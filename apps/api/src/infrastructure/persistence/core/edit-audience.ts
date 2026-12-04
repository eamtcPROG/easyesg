import type { EntityManager } from 'typeorm';
import { MEMBERSHIP_ROLE, MEMBERSHIP_STATUS } from '@api/modules/identity/membership/models/membership.model';
import { advisorEditAudience } from './advisor-edit-audience';

const EDIT_ROLES: readonly string[] = [MEMBERSHIP_ROLE.EDITOR, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR];

/**
 * Who holds edit access to some of the bound organization's entities — the Editors and the Organization Administrator
 * among its active members (182/135; FR-164's actors), and since task 121.2 the firm members who hold it through an
 * advisor relationship whose grant names one of the entities.
 *
 * **One query for the notices that reach them**: FR-166's report update (tasks 37.3, 67.7, 67.8) and FR-164's and
 * FR-165's (task 51.2). Who holds edit access is one rule, and a copy per producer is how two of them would come to
 * disagree about a new role — or, as task 121.2 found, about a new way of holding one. The members are read on the
 * caller's transaction, bound by `identity.membership`'s tenant policy; the advisors by `advisorEditAudience`, unbound,
 * for the organization this transaction is bound to — read back from the binding itself, so no caller can name another.
 * A member who also holds a firm's path is judged by their membership alone, as entry judges them.
 */
export async function editAudience(
  manager: EntityManager,
  scope: { readonly entityIds: readonly string[] },
): Promise<readonly string[]> {
  const members = await manager.query<{ account_id: string; role: string }[]>(
    `SELECT account_id, role FROM identity.membership WHERE status = $1 ORDER BY account_id`,
    [MEMBERSHIP_STATUS.ACTIVE],
  );
  const [bound] = await manager.query<{ organization_id: string | null }[]>(
    `SELECT NULLIF(current_setting('app.current_org', true), '')::uuid AS organization_id`,
  );
  const advisors =
    bound?.organization_id == null
      ? []
      : await advisorEditAudience(manager.dataSource, {
          clientOrganizationId: bound.organization_id,
          entityIds: scope.entityIds,
          now: new Date(),
        });
  // A direct membership wins over a firm's path (§12.5.6's task-117 row (5)): a member's own role decides, so a direct
  // viewer who edits through a firm is not reached as an editor here.
  const direct = new Set(members.map((row) => row.account_id));
  const editors = members.filter((row) => EDIT_ROLES.includes(row.role)).map((row) => row.account_id);
  return [...new Set([...editors, ...advisors.filter((accountId) => !direct.has(accountId))])].sort();
}

/** The entities the named reports belong to, bound — what a report-update notice's advisors are judged against. */
export async function entitiesOfReports(manager: EntityManager, reportIds: readonly string[]): Promise<readonly string[]> {
  if (reportIds.length === 0) return [];
  const rows = await manager.query<{ reporting_entity_id: string }[]>(
    `SELECT DISTINCT p.reporting_entity_id
       FROM core.report r
       JOIN core.reporting_period p ON p.id = r.reporting_period_id
      WHERE r.id = ANY($1::uuid[])
      ORDER BY p.reporting_entity_id`,
    [[...reportIds]],
  );
  return rows.map((row) => row.reporting_entity_id);
}

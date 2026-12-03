import type { AdvisorEntryPath } from '@api/modules/core/advisor/models/advisor-entry.model';
import { MEMBERSHIP_STATUS, type MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import {
  ADVISOR_RELATIONSHIP_COLUMNS,
  IS_ADVISOR_EDGE,
  toAdvisorRelationship,
  type AdvisorRelationshipRow,
} from '../core/advisor-relationship-row';

type Run = (sql: string, parameters: unknown[]) => Promise<unknown>;

interface EntryPathRow extends AdvisorRelationshipRow {
  firm_role: MembershipRole;
  in_staff_scope: boolean;
}

/**
 * A person's ways into a client through a firm (task 117.1; §12.5.6's task-117 row, *the resolver*) — the one
 * statement `AuthGuard`'s read and the switch both run, so the two judge the same rows.
 *
 * **It runs with `app.current_user` bound and no organization**, and names neither the person nor a firm: the
 * membership is the person's by `membership_self_select`, the relationships the person's firms' by
 * `org_relationship_member_select`, and the scope rows the person's own by `advisor_staff_scope_self_select` (migration
 * `1795737600000`). So a missing binding reads nothing and refuses, rather than admitting anyone.
 *
 * **The latest relationship per firm**, whatever its state — a closed one is what names a refusal's standing, and an
 * earlier closed one beside an open one is history, not a path.
 */
export async function readAdvisorEntryPaths(
  run: Run,
  input: { readonly clientOrganizationId: string },
): Promise<readonly AdvisorEntryPath[]> {
  const rows = (await run(
    `SELECT DISTINCT ON (r.organization_id)
            ${ADVISOR_RELATIONSHIP_COLUMNS},
            m.role AS firm_role,
            EXISTS (SELECT 1
                      FROM core.advisor_staff_scope s
                     WHERE s.organization_id = r.organization_id
                       AND s.client_organization_id = r.related_organization_id) AS in_staff_scope
       FROM core.org_relationship r
       JOIN identity.membership m ON m.organization_id = r.organization_id AND m.status = $2
      WHERE r.related_organization_id = $1 AND ${IS_ADVISOR_EDGE}
      ORDER BY r.organization_id, r.created_at DESC, r.id DESC`,
    [input.clientOrganizationId, MEMBERSHIP_STATUS.ACTIVE],
  )) as EntryPathRow[];

  return rows.map((row) => {
    const relationship = toAdvisorRelationship(row);
    return {
      firmOrganizationId: relationship.firmOrganizationId,
      firmRole: row.firm_role,
      inStaffScope: row.in_staff_scope,
      relationship: {
        state: relationship.state,
        entityScope: relationship.entityScope,
        expiresOn: relationship.expiresOn,
        stateChangedAt: relationship.stateChangedAt,
      },
    };
  });
}

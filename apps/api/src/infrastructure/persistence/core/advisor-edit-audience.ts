import type { DataSource } from 'typeorm';
import { advisorEditors, type MemberEntryPath } from '@api/modules/core/advisor/domain/advisor-editors';
import { MEMBERSHIP_STATUS, type MembershipRole } from '@api/modules/identity/membership/models/membership.model';
import {
  ADVISOR_RELATIONSHIP_COLUMNS,
  IS_ADVISOR_EDGE,
  toAdvisorRelationship,
  type AdvisorRelationshipRow,
} from './advisor-relationship-row';

interface MemberPathRow extends AdvisorRelationshipRow {
  account_id: string;
  firm_role: MembershipRole;
  in_staff_scope: boolean;
}

/**
 * The firm members holding edit access to some of a client's entities today (task 121.2; 182/135) — every active
 * member of every firm with an advisor relationship to the client, each with the firm's latest relationship and their
 * own staff scope, judged by `advisorEditors`, which is the entry judge's reading.
 *
 * **On a connection of its own, with no organization bound** (migration `1795910400000`): the firm's members and scope
 * rows are not the client's to read, so a job bound to the client cannot see them, and the policies that admit them to
 * `esg_worker` hold only while nothing is bound. `dataSource.query` borrows a connection that never saw the caller's
 * binding — the day's sweep's shape (task 51.2). On the request tier the policies admit nothing, so it reads nobody.
 *
 * `readAdvisorEntryPaths`' statement, with the person left open: the staff scope is matched to each member here, where
 * the request tier's `advisor_staff_scope_self_select` matches it to the person signed in.
 */
export async function advisorEditAudience(
  dataSource: DataSource,
  input: { readonly clientOrganizationId: string; readonly entityIds: readonly string[]; readonly now: Date },
): Promise<readonly string[]> {
  if (input.entityIds.length === 0) return [];
  const rows = await dataSource.query<MemberPathRow[]>(
    `SELECT DISTINCT ON (r.organization_id, m.account_id)
            ${ADVISOR_RELATIONSHIP_COLUMNS},
            m.account_id,
            m.role AS firm_role,
            EXISTS (SELECT 1
                      FROM core.advisor_staff_scope s
                     WHERE s.organization_id = r.organization_id
                       AND s.client_organization_id = r.related_organization_id
                       AND s.account_id = m.account_id) AS in_staff_scope
       FROM core.org_relationship r
       JOIN identity.membership m ON m.organization_id = r.organization_id AND m.status = $2
      WHERE r.related_organization_id = $1 AND ${IS_ADVISOR_EDGE}
      ORDER BY r.organization_id, m.account_id, r.created_at DESC, r.id DESC`,
    [input.clientOrganizationId, MEMBERSHIP_STATUS.ACTIVE],
  );
  const paths: MemberEntryPath[] = rows.map((row) => {
    const relationship = toAdvisorRelationship(row);
    return {
      accountId: row.account_id,
      path: {
        firmOrganizationId: relationship.firmOrganizationId,
        firmRole: row.firm_role,
        inStaffScope: row.in_staff_scope,
        relationship: {
          state: relationship.state,
          entityScope: relationship.entityScope,
          expiresOn: relationship.expiresOn,
          stateChangedAt: relationship.stateChangedAt,
          clientName: relationship.clientName,
        },
      },
    };
  });
  return advisorEditors({ paths, entityIds: input.entityIds, now: input.now });
}

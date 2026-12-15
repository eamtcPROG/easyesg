import { Injectable } from '@nestjs/common';
import type { AdvisorRelationshipStore } from '@api/modules/core/advisor/interfaces/advisor-relationship-store.interface';
import {
  OPEN_RELATIONSHIP_STATES,
  type AdvisorRelationship,
} from '@api/modules/core/advisor/models/advisor-relationship.model';
import { collated } from '../collation';
import { returnedRows } from '../returned-rows';
import { TenantRepository } from '../tenant-repository';
import {
  ADVISOR_RELATIONSHIP_COLUMNS,
  CLIENT_LISTED_STATES,
  IS_ADVISOR_EDGE,
  stateIn,
  toAdvisorRelationship,
  type AdvisorRelationshipRow,
} from './advisor-relationship-row';

/**
 * `ADVISOR_RELATIONSHIP_STORE` — the relationship on the request's own transaction (task 116.2).
 *
 * **No statement names an organization.** `core.org_relationship`'s SELECT and UPDATE policies admit a row whose firm
 * or client is the bound organization (§12.5.6's task-116 row (1)), so the firm and the client read the same row and a
 * third tenant reads nothing; which side may do what is the use case's (`actRefusal`), never a `WHERE` here.
 *
 * **The transition is one conditional `UPDATE`**: `state = ANY($from)` in the statement is the guard, so of two acts
 * racing on one row the second matches nothing and answers null.
 */
@Injectable()
export class AdvisorRelationshipStoreRepository
  extends TenantRepository<never>
  implements AdvisorRelationshipStore
{
  protected readonly entity = 'core.org_relationship' as never;

  async findRelationship(id: string): Promise<AdvisorRelationship | null> {
    const rows = await this.manager.query<AdvisorRelationshipRow[]>(
      `SELECT ${ADVISOR_RELATIONSHIP_COLUMNS} FROM core.org_relationship r WHERE r.id = $1 AND ${IS_ADVISOR_EDGE}`,
      [id],
    );
    return rows.length > 0 ? toAdvisorRelationship(rows[0]) : null;
  }

  async listFirmOpen(): Promise<readonly AdvisorRelationship[]> {
    // `organization_id = bound` is a predicate here, not a restated policy: the policy admits the rows the firm is the
    // client of too, and those are not its clients.
    const rows = await this.manager.query<AdvisorRelationshipRow[]>(
      `SELECT ${ADVISOR_RELATIONSHIP_COLUMNS} FROM core.org_relationship r
        WHERE r.organization_id = NULLIF(current_setting('app.current_org', true), '')::uuid
          AND ${IS_ADVISOR_EDGE} AND ${stateIn('r.state', OPEN_RELATIONSHIP_STATES)}
        ORDER BY r.created_at, r.id`,
    );
    return rows.map(toAdvisorRelationship);
  }

  async listFirm(): Promise<readonly AdvisorRelationship[]> {
    // As `listFirmOpen`: the firm's own rows, not the ones it is the client of.
    const rows = await this.manager.query<AdvisorRelationshipRow[]>(
      `SELECT ${ADVISOR_RELATIONSHIP_COLUMNS} FROM core.org_relationship r
        WHERE r.organization_id = NULLIF(current_setting('app.current_org', true), '')::uuid AND ${IS_ADVISOR_EDGE}
        ORDER BY ${collated('r.client_name')}, r.created_at DESC, r.id DESC`,
    );
    return rows.map(toAdvisorRelationship);
  }

  async listClient(): Promise<readonly AdvisorRelationship[]> {
    // `related_organization_id = bound` is a predicate here, as `listFirm`'s is: the policy admits the firm's side too.
    const rows = await this.manager.query<AdvisorRelationshipRow[]>(
      `SELECT ${ADVISOR_RELATIONSHIP_COLUMNS} FROM core.org_relationship r
        WHERE r.related_organization_id = NULLIF(current_setting('app.current_org', true), '')::uuid
          AND ${IS_ADVISOR_EDGE} AND ${stateIn('r.state', CLIENT_LISTED_STATES)}
        ORDER BY r.created_at DESC, r.id DESC`,
    );
    return rows.map(toAdvisorRelationship);
  }

  async settle(input: Parameters<AdvisorRelationshipStore['settle']>[0]): Promise<AdvisorRelationship | null> {
    const parameters: unknown[] = [input.id, input.from, input.to];
    // The state's time moves with the state alone, so a change of an active grant keeps when it was granted (§12.5.6's
    // task-119 row (4)).
    const assignments = [
      'state = $3',
      'state_changed_at = CASE WHEN r.state = $3 THEN r.state_changed_at ELSE now() END',
      'updated_at = now()',
    ];
    if (input.grant !== undefined) {
      parameters.push(input.grant.entityScope);
      assignments.push(`entity_scope = $${parameters.length}::uuid[]`);
      parameters.push(input.grant.expiresOn?.date ?? null);
      assignments.push(`expires_on = $${parameters.length}::date`);
      parameters.push(input.grant.expiresOn?.timezone ?? null);
      assignments.push(`expires_on_tz = $${parameters.length}`);
      parameters.push(input.grant.clientName);
      assignments.push(`client_name = $${parameters.length}`);
    }
    if (input.declineReason !== undefined) {
      parameters.push(input.declineReason);
      assignments.push(`decline_reason = $${parameters.length}`);
    }
    const rows = returnedRows<AdvisorRelationshipRow>(
      await this.manager.query(
        `UPDATE core.org_relationship r SET ${assignments.join(', ')}
          WHERE r.id = $1 AND r.state = ANY($2::text[]) AND ${IS_ADVISOR_EDGE}
          RETURNING ${ADVISOR_RELATIONSHIP_COLUMNS}`,
        parameters,
      ),
    );
    return rows.length > 0 ? toAdvisorRelationship(rows[0]) : null;
  }
}

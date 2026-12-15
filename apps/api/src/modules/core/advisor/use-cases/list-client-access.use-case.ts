import type { Clock } from '@api/contracts/clock.port';
import type { FirmWork } from '@api/contracts/firm-work.port';
import type { ReportingEntityStore } from '@api/modules/core/entity/interfaces/reporting-entity-store.interface';
import { stateAsRead } from '../domain/state-as-read';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { FirmReads } from '../interfaces/firm-reads.interface';
import { RELATIONSHIP_STATE, type RelationshipState } from '../models/advisor-relationship.model';
import type { ClientAccessEntry } from '../models/client-access.model';

/** The region's order (S-16): pending first, then active, then declined. Within each, the store's newest first. */
const REGION_ORDER: readonly RelationshipState[] = [
  RELATIONSHIP_STATE.PENDING,
  RELATIONSHIP_STATE.ACTIVE,
  RELATIONSHIP_STATE.DECLINED,
];

/**
 * UC-204 — the client's Organization Administrator reads, beside its members, every firm that asked it for access and
 * every firm that holds it (FR-198; task 119.2; §12.5.6's task-119 row (1), *the region's read*).
 *
 * **What is listed is what reads as a path or a request today**: `pending`, `active` and `declined`; an `active` row past
 * its last day reads `expired`, as entry already refuses it, and is not listed, as revoked, expired and ended ones are
 * not (FR-197 AC-5; OQ-26 (7)). The grant's entities are named under the client's own binding; the firm's side —
 * its name, who asked, and for an active grant the people able to enter — inside the firm's own scoped query, one firm
 * at a time, opened only for a relationship this read found listed (D-15).
 */
export class ListClientAccess {
  constructor(
    private readonly relationships: AdvisorRelationshipStore,
    private readonly entities: ReportingEntityStore,
    private readonly firmWork: FirmWork,
    private readonly firmReads: FirmReads,
    private readonly now: Clock,
  ) {}

  async execute(command: { readonly organizationId: string }): Promise<readonly ClientAccessEntry[]> {
    const now = this.now();
    const listed = (await this.relationships.listClient())
      .map((relationship) => ({ relationship, state: stateAsRead({ relationship, now }) }))
      .filter((row) => REGION_ORDER.includes(row.state))
      .sort((a, b) => REGION_ORDER.indexOf(a.state) - REGION_ORDER.indexOf(b.state));
    if (listed.length === 0) return [];

    const names = new Map((await this.entities.listEntities()).map((entity) => [entity.id, entity.name]));
    const entries: ClientAccessEntry[] = [];
    // One firm at a time: each read is a transaction of its own, and the region holds the few firms that asked.
    for (const { relationship, state } of listed) {
      const firm = await this.firmWork.inFirm({ organizationId: relationship.firmOrganizationId }, () =>
        this.firmReads.firmSide({
          clientOrganizationId: command.organizationId,
          requestedBy: relationship.requestedBy,
          withEnterers: state === RELATIONSHIP_STATE.ACTIVE,
        }),
      );
      entries.push({
        relationship,
        firm,
        entities: relationship.entityScope.flatMap((id) => {
          const name = names.get(id);
          return name === undefined ? [] : [{ id, name }];
        }),
      });
    }
    return entries;
  }
}

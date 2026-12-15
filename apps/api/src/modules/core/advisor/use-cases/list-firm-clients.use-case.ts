import type { OrganizationStore } from '@api/modules/core/organization/interfaces/organization-store.interface';
import type { AdvisorRelationshipStore } from '../interfaces/advisor-relationship-store.interface';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import { admitFirm } from './admit-firm';

/**
 * The firm's open clients, named as the relationship copies them (§12.5.6's task-116 row (7), (9); task 116.6) — what
 * S-16's scope control offers. The roster with every state, scope and expiry is 118.1's.
 */
export class ListFirmClients {
  constructor(
    private readonly organizations: OrganizationStore,
    private readonly relationships: AdvisorRelationshipStore,
  ) {}

  async execute(): Promise<readonly AdvisorRelationship[]> {
    await admitFirm(this.organizations);
    return this.relationships.listFirmOpen();
  }
}

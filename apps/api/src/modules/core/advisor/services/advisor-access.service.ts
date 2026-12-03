import { Injectable } from '@nestjs/common';
import type { LegalDate } from '@api/contracts/types/time';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import { DeclineAdvisorRequest } from '../use-cases/decline-advisor-request.use-case';
import { GrantAdvisorAccess } from '../use-cases/grant-advisor-access.use-case';
import { RevokeAdvisorAccess } from '../use-cases/revoke-advisor-access.use-case';
import { boundOrganizationId } from './bound-organization';

/**
 * The client's side of the relationship (FR-195 … FR-197; task 116.3): grant, decline and revoke, each judged from the
 * bound organization. S-16's screen for them is 119's.
 */
@Injectable()
export class AdvisorAccessService {
  constructor(
    private readonly grantAccess: GrantAdvisorAccess,
    private readonly declineRequest: DeclineAdvisorRequest,
    private readonly revokeAccess: RevokeAdvisorAccess,
  ) {}

  grant(input: {
    readonly relationshipId: string;
    readonly entityIds: readonly string[];
    readonly expiresOn: LegalDate | null;
  }): Promise<AdvisorRelationship> {
    return this.grantAccess.execute({ ...input, organizationId: boundOrganizationId() });
  }

  decline(input: { readonly relationshipId: string; readonly reason: string | null }): Promise<AdvisorRelationship> {
    return this.declineRequest.execute({ ...input, organizationId: boundOrganizationId() });
  }

  revoke(input: { readonly relationshipId: string }): Promise<AdvisorRelationship> {
    return this.revokeAccess.execute({ ...input, organizationId: boundOrganizationId() });
  }
}

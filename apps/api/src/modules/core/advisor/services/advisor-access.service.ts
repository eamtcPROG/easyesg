import { Injectable } from '@nestjs/common';
import type { LegalDate } from '@api/contracts/types/time';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import type { ClientAccessEntry } from '../models/client-access.model';
import { ChangeAdvisorGrant } from '../use-cases/change-advisor-grant.use-case';
import { DeclineAdvisorRequest } from '../use-cases/decline-advisor-request.use-case';
import { GenerateAccessCode, type GeneratedAccessCode } from '../use-cases/generate-access-code.use-case';
import { GrantAdvisorAccess } from '../use-cases/grant-advisor-access.use-case';
import { ListClientAccess } from '../use-cases/list-client-access.use-case';
import { RevokeAdvisorAccess } from '../use-cases/revoke-advisor-access.use-case';
import { boundOrganizationId } from './bound-organization';

/**
 * The client's side of the relationship (FR-195 … FR-198; tasks 116.3, 119): S-16's region, the grant, decline, change
 * and revocation, and the access code — each judged from the bound organization.
 */
@Injectable()
export class AdvisorAccessService {
  constructor(
    private readonly grantAccess: GrantAdvisorAccess,
    private readonly declineRequest: DeclineAdvisorRequest,
    private readonly revokeAccess: RevokeAdvisorAccess,
    private readonly changeGrant: ChangeAdvisorGrant,
    private readonly listAccess: ListClientAccess,
    private readonly generateAccessCode: GenerateAccessCode,
  ) {}

  list(): Promise<readonly ClientAccessEntry[]> {
    return this.listAccess.execute({ organizationId: boundOrganizationId() });
  }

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

  change(input: {
    readonly relationshipId: string;
    readonly entityIds: readonly string[];
    readonly expiresOn: LegalDate | null;
  }): Promise<AdvisorRelationship> {
    return this.changeGrant.execute({ ...input, organizationId: boundOrganizationId() });
  }

  generateCode(): Promise<GeneratedAccessCode> {
    return this.generateAccessCode.execute();
  }
}

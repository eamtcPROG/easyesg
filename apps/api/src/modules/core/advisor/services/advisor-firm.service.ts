import { Injectable } from '@nestjs/common';
import type { AdvisorRelationship } from '../models/advisor-relationship.model';
import { EndEngagement } from '../use-cases/end-engagement.use-case';
import { ListFirmClients } from '../use-cases/list-firm-clients.use-case';
import type { StaffScope } from '../interfaces/advisor-staff-scope-store.interface';
import { ListStaffScopes } from '../use-cases/list-staff-scopes.use-case';
import { ReadStaffScope } from '../use-cases/read-staff-scope.use-case';
import { RequestAdvisorAccess, type RequestAdvisorAccessCommand } from '../use-cases/request-advisor-access.use-case';
import { SetStaffScope } from '../use-cases/set-staff-scope.use-case';
import { boundOrganizationId } from './bound-organization';

/**
 * The firm's side (FR-191 … FR-194; tasks 116.6 … 116.8): asking a client, ending an engagement, and the staff's client
 * scopes over the firm's open clients.
 */
@Injectable()
export class AdvisorFirmService {
  constructor(
    private readonly requestAccess: RequestAdvisorAccess,
    private readonly endEngagement: EndEngagement,
    private readonly listClients: ListFirmClients,
    private readonly listScopes: ListStaffScopes,
    private readonly readScope: ReadStaffScope,
    private readonly setScope: SetStaffScope,
  ) {}

  request(input: RequestAdvisorAccessCommand): Promise<void> {
    return this.requestAccess.execute(input);
  }

  end(input: { readonly relationshipId: string }): Promise<AdvisorRelationship> {
    return this.endEngagement.execute({ ...input, organizationId: boundOrganizationId() });
  }

  clients(): Promise<readonly AdvisorRelationship[]> {
    return this.listClients.execute();
  }

  staffScopes(): Promise<readonly StaffScope[]> {
    return this.listScopes.execute();
  }

  staffScope(input: { readonly accountId: string }): Promise<readonly string[]> {
    return this.readScope.execute(input);
  }

  setStaffScope(input: {
    readonly accountId: string;
    readonly clientOrganizationIds: readonly string[];
  }): Promise<readonly string[]> {
    return this.setScope.execute(input);
  }
}

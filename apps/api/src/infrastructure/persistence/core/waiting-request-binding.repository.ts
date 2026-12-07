import { Injectable } from '@nestjs/common';
import type { WaitingRequestBinding } from '@api/modules/core/organization/interfaces/waiting-request-binding.interface';
import { TenantRepository } from '../tenant-repository';
import { BIND_WAITING_REQUESTS } from './waiting-request-binding';

/**
 * `WAITING_REQUEST_BINDING` on the request's transaction — a rename's half of the binding (task 245.1). The founding's
 * half runs inside `OrganizationFoundingStoreRepository`'s own transaction, by the same statement.
 */
@Injectable()
export class WaitingRequestBindingRepository extends TenantRepository<never> implements WaitingRequestBinding {
  protected readonly entity = 'core.org_relationship' as never;

  async bindTo(input: { readonly nameKey: string }): Promise<number> {
    const rows = await this.manager.query<{ id: string }[]>(BIND_WAITING_REQUESTS, [input.nameKey]);
    return rows.length;
  }
}

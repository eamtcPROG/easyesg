import { Injectable } from '@nestjs/common';
import type { WaitingRequestBinding } from '@api/modules/core/organization/interfaces/waiting-request-binding.interface';
import { returnedRows } from '../returned-rows';
import { TenantRepository } from '../tenant-repository';
import { BIND_WAITING_REQUESTS, announceBoundRequests, type BoundWaitingRequest } from './waiting-request-binding';

/**
 * `WAITING_REQUEST_BINDING` on the request's transaction — a rename's half of the binding (task 245.1), each
 * request it binds announced to the company on the same transaction (task 251.1). The founding's
 * half runs inside `OrganizationFoundingStoreRepository`'s own transaction, by the same statement.
 */
@Injectable()
export class WaitingRequestBindingRepository extends TenantRepository<never> implements WaitingRequestBinding {
  protected readonly entity = 'core.org_relationship' as never;

  async bindTo(input: { readonly nameKey: string }): Promise<number> {
    // An `UPDATE … RETURNING` answers `[rows, count]` through TypeORM; `returnedRows` takes the rows.
    const rows = returnedRows<BoundWaitingRequest>(await this.manager.query(BIND_WAITING_REQUESTS, [input.nameKey]));
    await announceBoundRequests(this.runner, rows);
    return rows.length;
  }
}

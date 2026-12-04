import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import type { ClientWork } from '@api/contracts/client-work.port';
import { CORE_DATA_SOURCE } from './data-source';
import { readInOrganization } from './read-in-organization';

/**
 * `CLIENT_WORK` on the request tier (task 118): a read bound to one client organization, the request's actor and the
 * grant's entities — `readInOrganization`'s transaction, which says how it is bound and why nothing of the firm's
 * request crosses into it.
 */
@Injectable()
export class RequestClientWork implements ClientWork {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  inClient<T>(
    scope: { readonly organizationId: string; readonly entityScope: readonly string[] },
    work: () => Promise<T>,
  ): Promise<T> {
    return readInOrganization({
      dataSource: this.dataSource,
      organizationId: scope.organizationId,
      entityScope: scope.entityScope,
      work,
    });
  }
}

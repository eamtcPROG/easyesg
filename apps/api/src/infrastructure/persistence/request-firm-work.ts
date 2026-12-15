import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import type { FirmWork } from '@api/contracts/firm-work.port';
import { CORE_DATA_SOURCE } from './data-source';
import { readInOrganization } from './read-in-organization';

/**
 * `FIRM_WORK` on the request tier (task 119.2; §12.5.6's task-119 row (1)): a read bound to one advisory firm and the
 * client's acting administrator, **narrowed by no entity set** — unset, never `{}`, which would be a grant of nothing:
 * a firm holds no entities, and nothing narrows its own rows — on `readInOrganization`'s transaction.
 */
@Injectable()
export class RequestFirmWork implements FirmWork {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  inFirm<T>(scope: { readonly organizationId: string }, work: () => Promise<T>): Promise<T> {
    return readInOrganization({ dataSource: this.dataSource, organizationId: scope.organizationId, entityScope: undefined, work });
  }
}

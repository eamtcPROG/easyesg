import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import type { ClientWork } from '@api/contracts/client-work.port';
import { CORE_DATA_SOURCE } from './data-source';
import { requestContext, runInRequestContext } from './request-context';
import { setTenantContext } from './tenant-context';

/**
 * `CLIENT_WORK` on the request tier (task 118): a `READ ONLY` transaction as the request's own role, bound to one client
 * organization, the request's actor and the grant's entities, holding a request context whose runner is that
 * transaction — so `TenantRepository` reads on it exactly as it reads on a request's.
 *
 * **The inner context is built, never copied from the firm's.** It carries the correlation id, the locale and the actor
 * the request already resolved, and nothing of the firm's binding: above all not `sharedReads`, the firm's memoized
 * reads, which inside a client would answer one tenant's question with another's rows.
 *
 * **Rolled back on every outcome**: the work reads, and `READ ONLY` refuses anything else, so there is nothing to
 * commit and releasing the connection is the only obligation either way.
 */
@Injectable()
export class RequestClientWork implements ClientWork {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async inClient<T>(
    scope: { readonly organizationId: string; readonly entityScope: readonly string[] },
    work: () => Promise<T>,
  ): Promise<T> {
    const outer = requestContext();
    if (outer?.actorId === undefined) {
      throw new Error('A read inside a client needs the acting account; the route needs a role gate');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    try {
      await queryRunner.startTransaction();
      await queryRunner.query('SET TRANSACTION READ ONLY');
      await setTenantContext(queryRunner, {
        organizationId: scope.organizationId,
        actorId: outer.actorId,
        entityScope: scope.entityScope,
      });
      return await runInRequestContext(
        {
          correlationId: outer.correlationId,
          locale: outer.locale,
          actorId: outer.actorId,
          organizationId: scope.organizationId,
          entityScope: scope.entityScope,
          queryRunner,
        },
        work,
      );
    } finally {
      if (queryRunner.isTransactionActive) await queryRunner.rollbackTransaction();
      await queryRunner.release();
    }
  }
}

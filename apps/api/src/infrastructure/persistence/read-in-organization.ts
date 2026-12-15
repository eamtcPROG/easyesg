import type { DataSource } from 'typeorm';
import { requestContext, runInRequestContext } from './request-context';
import { setTenantContext } from './tenant-context';

/**
 * A `READ ONLY` transaction as the request's own role, bound to another organization than the request's, the request's
 * actor and an entity set, holding a request context whose runner is that transaction — so `TenantRepository` reads on
 * it exactly as it reads on a request's. The one body of `CLIENT_WORK` (task 118) and `FIRM_WORK` (task 119), which
 * differ in whom they bind and why, never in how.
 *
 * **The inner context is built, never copied from the request's.** It carries the correlation id, the locale and the
 * actor the request already resolved, and nothing of the request's binding: above all not `sharedReads`, the request's
 * memoized reads, which inside another organization would answer one tenant's question with another's rows.
 *
 * **Rolled back on every outcome**: the work reads, and `READ ONLY` refuses anything else, so there is nothing to
 * commit and releasing the connection is the only obligation either way.
 */
export const readInOrganization = async <T>(input: {
  readonly dataSource: DataSource;
  readonly organizationId: string;
  /** The entities the read is narrowed to — `undefined` narrows nothing, and `[]` is a grant of nothing (task 117.3). */
  readonly entityScope: readonly string[] | undefined;
  readonly work: () => Promise<T>;
}): Promise<T> => {
  const outer = requestContext();
  if (outer?.actorId === undefined) {
    throw new Error('A read inside another organization needs the acting account; the route needs a role gate');
  }

  const queryRunner = input.dataSource.createQueryRunner();
  await queryRunner.connect();
  try {
    await queryRunner.startTransaction();
    await queryRunner.query('SET TRANSACTION READ ONLY');
    await setTenantContext(queryRunner, {
      organizationId: input.organizationId,
      actorId: outer.actorId,
      entityScope: input.entityScope,
    });
    return await runInRequestContext(
      {
        correlationId: outer.correlationId,
        locale: outer.locale,
        actorId: outer.actorId,
        organizationId: input.organizationId,
        entityScope: input.entityScope,
        queryRunner,
      },
      input.work,
    );
  } finally {
    if (queryRunner.isTransactionActive) await queryRunner.rollbackTransaction();
    await queryRunner.release();
  }
};

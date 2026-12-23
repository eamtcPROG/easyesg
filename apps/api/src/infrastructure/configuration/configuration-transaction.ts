import type { DataSource, QueryRunner } from 'typeorm';

/**
 * One transaction on a connection of its own, committed when `work` answers and rolled back when it throws — what every
 * write of the configuration store is (AD-4). Outside any request's transaction on purpose: a publication is in force
 * or it is not, whatever the request that asked for it does next.
 */
export async function inTransaction<T>(dataSource: DataSource, work: (runner: QueryRunner) => Promise<T>): Promise<T> {
  const runner = dataSource.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();
  try {
    const result = await work(runner);
    await runner.commitTransaction();
    return result;
  } catch (error) {
    await runner.rollbackTransaction();
    throw error;
  } finally {
    await runner.release();
  }
}

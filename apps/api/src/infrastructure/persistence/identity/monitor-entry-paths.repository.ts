import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { MonitorEntryPaths } from '@api/modules/core/monitor/interfaces/monitor-entry-paths.interface';
import type { MonitorClientPath, MonitorEntryPath } from '@api/modules/core/monitor/models/monitor-entry.model';
import { CORE_DATA_SOURCE } from '../data-source';
import { readMonitorClientPaths, readMonitorEntryPaths } from './monitor-entry-paths.queries';

/**
 * The `MonitorEntryPaths` adapter (task 248.1): the shared statement on a transaction of its own, binding only
 * `app.current_user` — `AdvisorEntryPathsRepository`'s discipline, for its reason.
 */
@Injectable()
export class MonitorEntryPathsRepository implements MonitorEntryPaths {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  pathsInto(input: {
    readonly accountId: string;
    readonly clientOrganizationId: string;
  }): Promise<readonly MonitorEntryPath[]> {
    return this.asPerson(input.accountId, (run) =>
      readMonitorEntryPaths(run, { clientOrganizationId: input.clientOrganizationId }),
    );
  }

  clientPaths(input: { readonly accountId: string }): Promise<readonly MonitorClientPath[]> {
    return this.asPerson(input.accountId, readMonitorClientPaths);
  }

  private async asPerson<T>(
    accountId: string,
    read: (run: (sql: string, parameters: unknown[]) => Promise<unknown>) => Promise<T>,
  ): Promise<T> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await queryRunner.query('SELECT set_config($1, $2, true)', ['app.current_user', accountId]);
      const answer = await read((sql, parameters) => queryRunner.query(sql, parameters));
      await queryRunner.commitTransaction();
      return answer;
    } catch (error) {
      if (queryRunner.isTransactionActive) await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}

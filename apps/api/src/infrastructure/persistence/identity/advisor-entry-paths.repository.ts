import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { AdvisorEntryPaths } from '@api/modules/core/advisor/interfaces/advisor-entry-paths.interface';
import type { AdvisorEntryPath } from '@api/modules/core/advisor/models/advisor-entry.model';
import { CORE_DATA_SOURCE } from '../data-source';
import { readAdvisorEntryPaths } from './advisor-entry-paths.queries';

/**
 * The `AdvisorEntryPaths` adapter (task 117.1): the shared statement on a transaction of its own, binding only
 * `app.current_user` — `SessionOrganizationStoreRepository`'s discipline, for its reason.
 */
@Injectable()
export class AdvisorEntryPathsRepository implements AdvisorEntryPaths {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async pathsInto(input: {
    readonly accountId: string;
    readonly clientOrganizationId: string;
  }): Promise<readonly AdvisorEntryPath[]> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await queryRunner.query('SELECT set_config($1, $2, true)', ['app.current_user', input.accountId]);
      const paths = await readAdvisorEntryPaths((sql, parameters) => queryRunner.query(sql, parameters), {
        clientOrganizationId: input.clientOrganizationId,
      });
      await queryRunner.commitTransaction();
      return paths;
    } catch (error) {
      if (queryRunner.isTransactionActive) await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}

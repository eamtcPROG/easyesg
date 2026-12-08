import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { ReportOpeningRecorder } from '@api/modules/core/monitor/interfaces/report-opening-recorder.interface';
import { CORE_DATA_SOURCE } from '../data-source';
import { setTenantContext } from '../tenant-context';

/**
 * The `ReportOpeningRecorder` adapter (task 248.1): `audit.monitor_report_opening`'s rows in one transaction of their own,
 * bound to the client and the officer and to nothing narrower — the insert policy reads the client's requests and
 * relationships, which an officer's report-narrowed binding would not change but a read-only one would refuse. Every row
 * or none: an entry over two reports records both or is refused.
 */
@Injectable()
export class ReportOpeningRecorderRepository implements ReportOpeningRecorder {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async record(input: Parameters<ReportOpeningRecorder['record']>[0]): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      await setTenantContext(queryRunner, {
        organizationId: input.clientOrganizationId,
        actorId: input.officerAccountId,
      });
      for (const opening of input.openings) {
        await queryRunner.query(
          `INSERT INTO audit.monitor_report_opening
             (organization_id, monitor_organization_id, monitor_name, officer_account_id, report_id)
           VALUES ($1, $2, $3, $4, $5)`,
          [input.clientOrganizationId, opening.monitorOrganizationId, opening.monitorName, input.officerAccountId, opening.reportId],
        );
      }
      await queryRunner.commitTransaction();
    } catch (error) {
      if (queryRunner.isTransactionActive) await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}

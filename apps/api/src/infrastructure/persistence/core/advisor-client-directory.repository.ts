import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type {
  AdvisorClientCandidate,
  AdvisorClientDirectory,
} from '@api/modules/core/advisor/interfaces/advisor-client-directory.interface';
import { emailIdentityKey } from '@api/modules/identity/account/domain/email-address';
import { ACCOUNT_STATUS } from '@api/modules/identity/account/models/account.model';
import { MEMBERSHIP_ROLE, MEMBERSHIP_STATUS } from '@api/modules/identity/membership/models/membership.model';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `ADVISOR_CLIENT_DIRECTORY` — whom a firm's address names (task 116.7; 182/145).
 *
 * **Its own transaction, binding only `app.current_user`**, as `AccountMembershipStoreRepository` does and for the same
 * reason: the request's transaction is bound to the firm, and `identity.membership`'s self-select and
 * `organization_directory_select` hold only for the bound account with no organization bound — so on the request's
 * transaction this would answer nothing, silently, for every address. `identity.account` carries no row security, so
 * the account is found by its key first and then bound; nothing is written.
 */
@Injectable()
export class AdvisorClientDirectoryRepository implements AdvisorClientDirectory {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async administeredBy(input: { readonly email: string }): Promise<readonly AdvisorClientCandidate[]> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    try {
      const accounts = (await queryRunner.query(
        `SELECT id FROM identity.account WHERE lower(email) = $1 AND status = $2`,
        [emailIdentityKey(input.email), ACCOUNT_STATUS.ACTIVE],
      )) as { id: string }[];
      if (accounts.length === 0) {
        await queryRunner.commitTransaction();
        return [];
      }

      await queryRunner.query('SELECT set_config($1, $2, true)', ['app.current_user', accounts[0].id]);
      const rows = (await queryRunner.query(
        `SELECT o.id, o.name, o.type
           FROM identity.membership m
           JOIN core.organization o ON o.id = m.organization_id
          WHERE m.status = $1 AND m.role = $2
          ORDER BY o.id`,
        [MEMBERSHIP_STATUS.ACTIVE, MEMBERSHIP_ROLE.ORGANIZATION_ADMINISTRATOR],
      )) as { id: string; name: string; type: string }[];
      await queryRunner.commitTransaction();
      return rows.map((row) => ({ organizationId: row.id, name: row.name, type: row.type }));
    } catch (error) {
      if (queryRunner.isTransactionActive) await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}

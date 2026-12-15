import { Injectable } from '@nestjs/common';
import type { AccessCodeStore } from '@api/modules/core/advisor/interfaces/access-code-store.interface';
import { returnedRows } from '../returned-rows';
import { TenantRepository } from '../tenant-repository';

/**
 * `ACCESS_CODE_STORE` — `core.advisor_access_code` on the request's own transaction (task 119.5; §12.5.6's task-119
 * row (3)). The two methods run under different bindings, and the migration's docblock says which policy answers each:
 *
 *  - **`replace`** runs on the client's request, bound to the client, so the tenant policies admit its own row and the
 *    statement names no organization — it is taken from the binding, as `advisor_staff_scope`'s insert takes it.
 *  - **`spend`** runs on the firm's request, bound to the firm, and binds `app.current_access_code` on that same
 *    transaction: the bearer `DELETE` policy admits the one row the hash names while it has not ended, and `RETURNING`
 *    reads it through the bearer `SELECT`. The binding is transaction-local (`set_config(…, true)`), so it ends with the
 *    request, and the deletion commits or rolls back with the relationship the request creates.
 */
@Injectable()
export class AccessCodeStoreRepository extends TenantRepository<never> implements AccessCodeStore {
  protected readonly entity = 'core.advisor_access_code' as never;

  async replace(input: {
    readonly codeHash: string;
    readonly organizationName: string;
    readonly expiresAt: Date;
  }): Promise<void> {
    await this.manager.query(
      `INSERT INTO core.advisor_access_code (organization_id, code_hash, organization_name, expires_at, created_by)
       VALUES (NULLIF(current_setting('app.current_org', true), '')::uuid, decode($1, 'hex'), $2, $3,
               NULLIF(current_setting('app.current_user', true), '')::uuid)
       ON CONFLICT (organization_id) DO UPDATE
          SET code_hash = EXCLUDED.code_hash, organization_name = EXCLUDED.organization_name,
              expires_at = EXCLUDED.expires_at, created_by = EXCLUDED.created_by, created_at = now()`,
      [input.codeHash, input.organizationName, input.expiresAt],
    );
  }

  async spend(input: { readonly codeHash: string }): Promise<{
    readonly organizationId: string;
    readonly organizationName: string;
  } | null> {
    await this.manager.query(`SELECT set_config('app.current_access_code', $1, true)`, [input.codeHash]);
    const deleted = returnedRows<{ organization_id: string; organization_name: string }>(
      await this.manager.query(
        `DELETE FROM core.advisor_access_code
          WHERE code_hash = decode($1, 'hex') AND expires_at > now()
          RETURNING organization_id, organization_name`,
        [input.codeHash],
      ),
    );
    // Unbound again at once: nothing later on the firm's transaction has a reason to read by the code.
    await this.manager.query(`SELECT set_config('app.current_access_code', '', true)`);
    return deleted.length === 0
      ? null
      : { organizationId: deleted[0].organization_id, organizationName: deleted[0].organization_name };
  }
}

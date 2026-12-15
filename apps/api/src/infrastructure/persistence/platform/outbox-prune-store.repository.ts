import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import type { OutboxPruneStore } from '@api/modules/platform/audit/interfaces/outbox-prune-store.interface';
import type { DispatchedEvent } from '@api/modules/platform/audit/models/outbox-prune.model';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `OUTBOX_PRUNE_STORE` on the worker, as `esg_worker` (task 279; `architecture.md` §12.5.6's task-279 row (2)).
 *
 * **It calls the two functions and states no period** (migration `1796947200000`): both measure thirty days by the
 * database's clock, and this role holds no `DELETE` on the table, so nothing written here can remove a row still to be
 * sent or sent lately. Each call is one statement and its own transaction, so a batch goes whole or not at all. The
 * outbox carries no row security, so neither binds an organization.
 */
@Injectable()
export class OutboxPruneStoreRepository implements OutboxPruneStore {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async past(input: { readonly after: string | null; readonly limit: number }): Promise<readonly DispatchedEvent[]> {
    const rows: { id: string; idempotency_key: string; event_type: string }[] = await this.dataSource.query(
      `SELECT id, idempotency_key, event_type FROM audit.outbox_past_retention($1::uuid, $2::integer)`,
      [input.after, input.limit],
    );
    return rows.map((row) => ({ id: row.id, jobId: row.idempotency_key, eventType: row.event_type }));
  }

  async prune({ ids }: { readonly ids: readonly string[] }): Promise<number> {
    const [{ pruned }]: { pruned: number }[] = await this.dataSource.query(
      `SELECT audit.prune_outbox($1::uuid[]) AS pruned`,
      [ids],
    );
    return pruned;
  }
}

import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import type { PartitionUpkeepStore } from '@api/modules/platform/audit/interfaces/partition-upkeep-store.interface';
import type { StoreUpkeep } from '@api/modules/platform/audit/models/partition-upkeep.model';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `PARTITION_UPKEEP_STORE` on the worker, as `esg_worker` (task 262; `architecture.md` §12.5.6's task-262 row (3)).
 *
 * **It calls the two functions and states nothing itself.** `audit.make_partitions_ahead()` and
 * `audit.drop_expired_partitions()` (migration `1796601600000`) hold the plan, the lead and the retention and run as the
 * stores' owner; this role may execute them and holds no `UPDATE`, `DELETE` or `TRUNCATE` on any store, so nothing
 * written here can cut a partition early or touch a row. Each call is one statement, so its own transaction: a night's
 * making, or its cutting, commits whole or not at all. Bound to no organization: neither function reads a tenant row.
 */
@Injectable()
export class PartitionUpkeepStoreRepository implements PartitionUpkeepStore {
  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async makeAhead(): Promise<readonly StoreUpkeep[]> {
    // `bigint` reaches the driver as text; a default partition's count fits a JavaScript number with room to spare.
    const rows: { store: string; made: number; refused: number; default_rows: string }[] = await this.dataSource.query(
      `SELECT store, made, refused, default_rows FROM audit.make_partitions_ahead()`,
    );
    return rows.map((row) => ({
      store: row.store,
      made: row.made,
      refused: row.refused,
      defaultRows: Number(row.default_rows),
    }));
  }

  async dropExpired(): Promise<readonly string[]> {
    const rows: { cut: string }[] = await this.dataSource.query(`SELECT audit.drop_expired_partitions() AS cut`);
    return rows.map((row) => row.cut);
  }
}

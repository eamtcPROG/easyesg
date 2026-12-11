import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import type { LatestFactorSet, LatestFactorSets } from '@api/contracts/latest-factor-set.port';
import { EMISSION_FACTOR_SET_CONFIG_KIND } from '@api/modules/core/calculator/constants/calculator.constants';
import { readFactorSetPayload } from '@api/modules/core/calculator/domain/factor-set-payload';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `LATEST_FACTOR_SETS` (task 266; `architecture.md` §12.5.6's task-266 row (1), (a)) — the country's set in the
 * schedule window that starts latest, an open start counting earliest, read with the calculator's own payload reader.
 *
 * **From the store's tables, not the replica's cache**: the worker runs this moments after the publication that moved
 * the schedule, inside the five seconds a replica may still hold the version before it, and the seed runs it with no
 * cache at all. `config.entry_*` is readable by every runtime role, the seed's `esg_app` and the worker's `esg_worker`.
 *
 * Takes the data source rather than a request's runner, so it reads the same bound or not: configuration carries no
 * tenant.
 */
@Injectable()
export class LatestFactorSetRepository implements LatestFactorSets {
  private readonly logger = new Logger(LatestFactorSetRepository.name);

  constructor(@InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource) {}

  async latest(input: { readonly country: string }): Promise<LatestFactorSet | null> {
    const rows = await this.dataSource.query<{ revision: number; payload: unknown }[]>(
      `SELECT v.revision, v.payload
         FROM config.entry_schedule s
         JOIN config.entry_version v ON v.id = s.version_id
        WHERE s.kind = $1 AND s.scope = $2
        ORDER BY lower(s.validity) DESC NULLS LAST
        LIMIT 1`,
      [EMISSION_FACTOR_SET_CONFIG_KIND, input.country],
    );
    if (rows.length === 0) return null;
    const [row] = rows;

    // The store refuses a set this reader would not read (task 37.4), so an unreadable one is a defect to surface.
    const reading = readFactorSetPayload(row.payload);
    if (!reading.readable) {
      this.logger.error(
        `Configuration entry ${EMISSION_FACTOR_SET_CONFIG_KIND}/${input.country} (revision ${row.revision}) is ` +
          `unreadable: ${reading.reason}`,
      );
      return null;
    }
    return {
      country: input.country,
      revision: row.revision,
      label: reading.label,
      sources: [...reading.sources.values()].map((source) => ({
        key: source.key,
        ghgScope: source.ghgScope,
        emissionFactor: source.emissionFactor,
        units: [...source.units].map(([code, megawattHours]) => ({ code, megawattHours })),
        reference: source.reference,
      })),
    };
  }
}

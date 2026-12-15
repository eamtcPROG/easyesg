import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { ConfigurationPublisher } from '@api/infrastructure/configuration/configuration-publisher.service';
import { HELP_DOWNLOAD_KIND } from '@api/modules/platform/content/constants/help-download.constants';
import type { HeldDownload, HelpDownloadSlots } from '@api/modules/platform/content/interfaces/help-download-slots.interface';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * `HELP_DOWNLOAD_SLOTS` (task 266; `architecture.md` §12.5.6's task-266 row (b)) — a download's undated slot read straight
 * from `config.entry_*`, as A-03's and A-05's stores read theirs, and published through `ConfigurationPublisher` against
 * the revision read, so a slower concurrent keeping is refused rather than publishing over a faster one.
 *
 * **Not the store's cache**: the seed and the worker each read the slot moments after a publication may have moved it,
 * inside the five seconds a replica can lag. The slot is the undated one, `[,)`, the window a download is published into
 * and the one `expectedRevision` is judged against; the request tier's replicas read the change on their next poll. Built by the seed's entrypoint with no container, which is why it takes its
 * two collaborators by constructor and nothing ambient.
 */
@Injectable()
export class HelpDownloadSlotsRepository implements HelpDownloadSlots {
  constructor(
    @InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource,
    private readonly publisher: ConfigurationPublisher,
  ) {}

  async inForce(input: { readonly key: string }): Promise<HeldDownload | null> {
    const rows = await this.dataSource.query<{ revision: number; payload: unknown }[]>(
      `SELECT v.revision, v.payload
         FROM config.entry_schedule s JOIN config.entry_version v ON v.id = s.version_id
        WHERE s.kind = $1 AND s.scope = $2 AND s.validity = '[,)'::daterange`,
      [HELP_DOWNLOAD_KIND, input.key],
    );
    return rows.length === 0 ? null : { revision: rows[0].revision, payload: rows[0].payload };
  }

  async publish(input: {
    readonly key: string;
    readonly payload: Record<string, unknown>;
    readonly expectedRevision: number;
  }): Promise<{ readonly revision: number }> {
    const { revision } = await this.publisher.publish({
      kind: HELP_DOWNLOAD_KIND,
      scope: input.key,
      payload: input.payload,
      expectedRevision: input.expectedRevision,
    });
    return { revision };
  }
}

import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { ConfigurationPublisher } from '@api/infrastructure/configuration/configuration-publisher.service';
import { ConfigurationRevisionMismatchError } from '@api/infrastructure/configuration/configuration-revision-mismatch.error';
import { ConfigurationStore } from '@api/infrastructure/configuration/configuration-store.service';
import { PlatformStatusChangedError } from '@api/modules/platform/admin/errors/platform-status.errors';
import type {
  PlatformStatusPublicationRequest,
  PlatformStatusStore,
} from '@api/modules/platform/admin/interfaces/platform-status-store.interface';
import type {
  PlatformStatusPublication,
  StoredPlatformStatus,
} from '@api/modules/platform/admin/models/platform-status.model';
import {
  PLATFORM_STATUS_CONFIG_KIND,
  PLATFORM_STATUS_CONFIG_SCOPE,
} from '@api/modules/platform/support/constants/platform-status.constants';
import { platformStatusPayload, readPlatformStatus } from '@api/modules/platform/support/domain/platform-status';
import { CORE_DATA_SOURCE } from '../data-source';

/**
 * A-24's store adapter (task 233) — `LegalControllerStoreRepository`'s shape over the `platform_status` slot: read from
 * the store's tables rather than its cache, for who published what is in force and for what is in force *now*, and
 * published into through `ConfigurationPublisher`, whose revision check refuses a stale publication.
 *
 * **`ConfigurationPayloadRefusedError` is not mapped**, A-21's reason: the kind's rule and the use case judge a status by
 * one function, so a refusal here would be a defect to see as one.
 */
@Injectable()
export class PlatformStatusStoreRepository implements PlatformStatusStore {
  constructor(
    @InjectDataSource(CORE_DATA_SOURCE) private readonly dataSource: DataSource,
    private readonly publisher: ConfigurationPublisher,
    private readonly configurationStore: ConfigurationStore,
  ) {}

  async read(): Promise<StoredPlatformStatus> {
    const rows = await this.dataSource.query<InForceRow[]>(IN_FORCE, [
      PLATFORM_STATUS_CONFIG_KIND,
      PLATFORM_STATUS_CONFIG_SCOPE,
    ]);
    const row = rows.at(0);
    if (row === undefined) return { status: null, revision: 0, changedByEmail: null, changedAt: null };
    return {
      status: readPlatformStatus(row.payload),
      revision: row.revision,
      changedByEmail: row.changed_by_email,
      changedAt: row.published_at,
    };
  }

  async publish(request: PlatformStatusPublicationRequest): Promise<PlatformStatusPublication> {
    const version = await this.publisher
      .publish({
        kind: PLATFORM_STATUS_CONFIG_KIND,
        scope: PLATFORM_STATUS_CONFIG_SCOPE,
        payload: platformStatusPayload(request.status),
        actorId: request.operatorId,
        expectedRevision: request.expectedRevision,
      })
      .catch((error: unknown) => {
        throw error instanceof ConfigurationRevisionMismatchError ? new PlatformStatusChangedError() : error;
      });

    // This replica's help centre reports it at once, the others on their next poll (AD-4); `poll`, A-18's reason.
    await this.configurationStore.poll();

    return { id: version.id, revision: version.revision };
  }
}

/** What is in force in the unbounded slot, with the address of the operator who published it. */
const IN_FORCE = `SELECT v.revision, v.payload, v.published_at, operator.email AS changed_by_email
                    FROM config.entry_schedule s
                    JOIN config.entry_version v ON v.id = s.version_id
                    LEFT JOIN identity.admin_account operator ON operator.id = v.created_by
                   WHERE s.kind = $1 AND s.scope = $2 AND s.validity = '[,)'::daterange`;

interface InForceRow {
  revision: number;
  payload: unknown;
  published_at: Date | null;
  changed_by_email: string | null;
}

import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Locale } from '@easyesg/i18n';
import { CLOCK, type Clock } from '@api/contracts/clock.port';
import { ConfigurationStore } from '@api/infrastructure/configuration/configuration-store.service';
import { PLATFORM_STATUS_CONFIG_KIND, PLATFORM_STATUS_CONFIG_SCOPE } from '../constants/platform-status.constants';
import {
  type MaintenanceWindow,
  maintenanceShown,
  messageFor,
  type PlatformState,
  readPlatformStatus,
} from '../domain/platform-status';
import { PlatformStatusUnavailableError } from '../errors/support.errors';

/**
 * The platform's status as S-32 reports it (task 233; §12.5.6's task-233 row (5)), from the store's cache — an A-24
 * publication reaches every replica within the store's poll (AD-4). **Validated, never cast**, and refused where none is
 * readable, logged at `error` on every read — `SupportChannelService`'s shape — so whoever corrects it sees the line
 * stop. HTTP only: nothing on the worker reads it.
 */
@Injectable()
export class PlatformStatusService {
  private readonly logger = new Logger(PlatformStatusService.name);

  constructor(
    private readonly configurationStore: ConfigurationStore,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  /** The status in force as a reader of `locale` is told it — the message in their language or Romanian's (row (3)). */
  published({ locale }: { readonly locale: Locale }): PublishedPlatformStatus {
    const artefact = `${PLATFORM_STATUS_CONFIG_KIND}/${PLATFORM_STATUS_CONFIG_SCOPE}`;
    const entry = this.configurationStore.get({ kind: PLATFORM_STATUS_CONFIG_KIND, scope: PLATFORM_STATUS_CONFIG_SCOPE });
    if (!entry) {
      this.logger.error(`No ${artefact} is in force; the help centre reports no platform status`);
      throw new PlatformStatusUnavailableError();
    }
    const status = readPlatformStatus(entry.payload);
    if (status === null || entry.publishedAt === null) {
      this.logger.error(
        `Configuration entry ${artefact} (revision ${entry.revision}) is malformed; the help centre reports no platform status until it is replaced`,
      );
      throw new PlatformStatusUnavailableError();
    }
    return {
      state: status.state,
      message: messageFor({ messages: status.messages, locale }),
      maintenance: maintenanceShown(status.maintenance, this.now()),
      publishedAt: entry.publishedAt,
    };
  }
}

/** What S-32's card says: the state, the message a reader is served, the window until it ends, and when it was said. */
export interface PublishedPlatformStatus {
  readonly state: PlatformState;
  readonly message: { readonly text: string; readonly locale: Locale } | null;
  readonly maintenance: MaintenanceWindow | null;
  readonly publishedAt: Date;
}

import { Injectable, Logger } from '@nestjs/common';
import { ConfigurationStore } from '@api/infrastructure/configuration/configuration-store.service';
import {
  MONITOR_INVITATION_CAP_CONFIG_KIND,
  MONITOR_INVITATION_CAP_CONFIG_SCOPE,
  MONITOR_REQUEST_THROTTLE_CONFIG_KIND,
  MONITOR_REQUEST_THROTTLE_CONFIG_SCOPE,
} from '../constants/monitor.constants';
import type { MonitorRequestLimits } from '../interfaces/monitor-request-limits.interface';

const HOUR_MS = 3_600_000;

/**
 * `MONITOR_REQUEST_LIMITS` over the configuration store (§12.5.6's task-245 row (3), (4)). **Validated, never cast**,
 * as `AdvisorRequestThrottleService` reads its artefact: a value that is not a positive whole number reads as none,
 * logged with its revision, and the request fails closed.
 */
@Injectable()
export class MonitorRequestLimitsService implements MonitorRequestLimits {
  private readonly logger = new Logger(MonitorRequestLimitsService.name);

  constructor(private readonly configurationStore: ConfigurationStore) {}

  windowMs(): number | null {
    const hours = this.positiveWhole({
      kind: MONITOR_REQUEST_THROTTLE_CONFIG_KIND,
      scope: MONITOR_REQUEST_THROTTLE_CONFIG_SCOPE,
      field: 'windowHours',
    });
    return hours === null ? null : hours * HOUR_MS;
  }

  invitationsPerDay(): number | null {
    return this.positiveWhole({
      kind: MONITOR_INVITATION_CAP_CONFIG_KIND,
      scope: MONITOR_INVITATION_CAP_CONFIG_SCOPE,
      field: 'perDay',
    });
  }

  private positiveWhole(input: { readonly kind: string; readonly scope: string; readonly field: string }): number | null {
    const entry = this.configurationStore.get({ kind: input.kind, scope: input.scope });
    if (!entry) return null;
    const value = entry.payload[input.field];
    if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
      this.logger.error(
        `Configuration entry ${input.kind}/${input.scope} (revision ${entry.revision}) is malformed; refusing monitor requests`,
      );
      return null;
    }
    return value;
  }
}

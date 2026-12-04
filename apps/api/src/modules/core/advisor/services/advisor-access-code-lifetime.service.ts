import { Injectable, Logger } from '@nestjs/common';
import { ConfigurationStore } from '@api/infrastructure/configuration/configuration-store.service';
import {
  ADVISOR_ACCESS_CODE_LIFETIME_CONFIG_KIND,
  ADVISOR_ACCESS_CODE_LIFETIME_CONFIG_SCOPE,
} from '../constants/advisor.constants';
import type { AccessCodeLifetime } from '../interfaces/access-code-lifetime.interface';

const HOUR_MS = 3_600_000;

/**
 * `ACCESS_CODE_LIFETIME` over the configuration store (182/145; §12.5.6's task-119 row (2)). **Validated, never
 * cast**, as the request throttle is read: a lifetime that is not a positive whole number of hours reads as none, logged
 * with its revision, and the generation fails closed.
 */
@Injectable()
export class AdvisorAccessCodeLifetimeService implements AccessCodeLifetime {
  private readonly logger = new Logger(AdvisorAccessCodeLifetimeService.name);

  constructor(private readonly configurationStore: ConfigurationStore) {}

  lifetimeMs(): number | null {
    const entry = this.configurationStore.get({
      kind: ADVISOR_ACCESS_CODE_LIFETIME_CONFIG_KIND,
      scope: ADVISOR_ACCESS_CODE_LIFETIME_CONFIG_SCOPE,
    });
    if (!entry) return null;
    const hours = entry.payload.lifetimeHours;
    if (typeof hours !== 'number' || !Number.isInteger(hours) || hours <= 0) {
      this.logger.error(
        `Configuration entry ${ADVISOR_ACCESS_CODE_LIFETIME_CONFIG_KIND}/${ADVISOR_ACCESS_CODE_LIFETIME_CONFIG_SCOPE} ` +
          `(revision ${entry.revision}) is malformed; refusing access codes`,
      );
      return null;
    }
    return hours * HOUR_MS;
  }
}

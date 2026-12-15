import { Injectable, Logger } from '@nestjs/common';
import { ConfigurationStore } from '@api/infrastructure/configuration/configuration-store.service';
import {
  ADVISOR_REQUEST_THROTTLE_CONFIG_KIND,
  ADVISOR_REQUEST_THROTTLE_CONFIG_SCOPE,
} from '../constants/advisor.constants';
import type { AdvisorRequestThrottle } from '../interfaces/advisor-request-throttle.interface';

const HOUR_MS = 3_600_000;

/**
 * `ADVISOR_REQUEST_THROTTLE` over the configuration store (182/146; §12.5.6's task-116 row (4)). **Validated, never
 * cast**, as `OrganizationVocabularyService` reads its artefacts: a window that is not a positive whole number of hours
 * reads as none, logged with its revision, and the request fails closed.
 */
@Injectable()
export class AdvisorRequestThrottleService implements AdvisorRequestThrottle {
  private readonly logger = new Logger(AdvisorRequestThrottleService.name);

  constructor(private readonly configurationStore: ConfigurationStore) {}

  windowMs(): number | null {
    const entry = this.configurationStore.get({
      kind: ADVISOR_REQUEST_THROTTLE_CONFIG_KIND,
      scope: ADVISOR_REQUEST_THROTTLE_CONFIG_SCOPE,
    });
    if (!entry) return null;
    const hours = entry.payload.windowHours;
    if (typeof hours !== 'number' || !Number.isInteger(hours) || hours <= 0) {
      this.logger.error(
        `Configuration entry ${ADVISOR_REQUEST_THROTTLE_CONFIG_KIND}/${ADVISOR_REQUEST_THROTTLE_CONFIG_SCOPE} ` +
          `(revision ${entry.revision}) is malformed; refusing advisor requests`,
      );
      return null;
    }
    return hours * HOUR_MS;
  }
}

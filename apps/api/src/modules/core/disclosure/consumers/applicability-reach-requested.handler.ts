import { Injectable } from '@nestjs/common';
import { HandlesJob, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { RetriesWith } from '@api/infrastructure/queue/retries-with';
import { APPLICABILITY_REACH_REQUESTED, APPLICABILITY_REACH_RETRY } from '../constants/disclosure.constants';
import { CountApplicabilityReach } from '../use-cases/count-applicability-reach.use-case';

/**
 * A console asking how many a threshold change reaches, on the worker, from the outbox (task 296; UX-123; AD-10).
 * **Attempted once** (`architecture.md` §12.5.6's task-296 row (9)): an operator is waiting on this answer and stops
 * after a minute, so a retry would count for nobody — the console asks again, anew.
 */
@Injectable()
@HandlesJob(APPLICABILITY_REACH_REQUESTED)
@RetriesWith(APPLICABILITY_REACH_RETRY)
export class ApplicabilityReachRequestedHandler implements JobHandler {
  constructor(private readonly countApplicabilityReach: CountApplicabilityReach) {}

  async handle(payload: Record<string, unknown>): Promise<void> {
    const { countId } = payload;
    if (typeof countId !== 'string' || countId === '') {
      throw new Error(`${APPLICABILITY_REACH_REQUESTED} payload names no count.`);
    }
    await this.countApplicabilityReach.execute({ countId });
  }
}

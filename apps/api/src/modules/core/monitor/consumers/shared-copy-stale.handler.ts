import { Injectable } from '@nestjs/common';
import { isUuid } from '@api/contracts/types/uuid';
import { HandlesJob, occurredAtMicrosOf, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { MONITOR_SHARED_COPY_STALE } from '../constants/monitor.constants';
import { KeepSharedCopyInStep } from '../use-cases/keep-shared-copy-in-step.use-case';

/**
 * A relationship's copy made stale, on the worker (task 249.1; FR-229; UC-234 steps 1 … 4). **The adapter and nothing
 * more**: it reads the relationship, the monitor the outbox row is filed under, and the moment of the change, and hands
 * them to `KeepSharedCopyInStep`. A job delivered again writes the same copy, so it needs no key of its own.
 */
@Injectable()
@HandlesJob(MONITOR_SHARED_COPY_STALE)
export class SharedCopyStaleHandler implements JobHandler {
  constructor(private readonly keep: KeepSharedCopyInStep) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    const { relationshipId, organizationId } = payload;
    // A malformed job is a defect, not a copy to guess at.
    if (!isUuid(relationshipId) || !isUuid(organizationId)) {
      throw new Error(`${MONITOR_SHARED_COPY_STALE} payload is missing its relationship or its monitor.`);
    }
    await this.keep.execute({
      monitorOrganizationId: organizationId,
      relationshipId,
      staleSinceMicros: occurredAtMicrosOf(payload, context.jobName),
    });
  }
}

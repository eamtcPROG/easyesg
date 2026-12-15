import { Injectable, Logger } from '@nestjs/common';
import { HandlesJob, occurredAtMicrosOf, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { RunsDaily } from '@api/infrastructure/schedule/runs-daily';
import { RELATIONSHIP_EXPIRY, RELATIONSHIP_EXPIRY_SLOT } from '../constants/advisor.constants';
import { ExpireRelationships } from '../use-cases/expire-relationships.use-case';

/**
 * The night's expiry of advisor relationships, on the worker, from the outbox row `ScheduleTicker` writes at its slot
 * (task 116.3; FR-203). **The adapter and nothing more**: it reads the moment the slot opened and hands it to
 * `ExpireRelationships`.
 */
@Injectable()
@HandlesJob(RELATIONSHIP_EXPIRY)
@RunsDaily(RELATIONSHIP_EXPIRY_SLOT)
export class RelationshipExpiryHandler implements JobHandler {
  private readonly logger = new Logger(RelationshipExpiryHandler.name);

  constructor(private readonly expire: ExpireRelationships) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    const asOf = new Date(Math.floor(occurredAtMicrosOf(payload, context.jobName) / 1000));
    const night = await this.expire.execute({ asOf });
    this.logger.log(
      `Expired ${night.expired} advisor relationship(s) past their last day; announced ${night.announcedExpiring} expiring`,
    );
  }
}

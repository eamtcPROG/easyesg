import { Injectable } from '@nestjs/common';
import { isRelationshipNotice } from '@api/contracts/advisor-relationship-notice';
import { isLegalDate, type LegalDate } from '@api/contracts/types/time';
import { HandlesJob, type JobContext, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { RELATIONSHIP_CHANGED } from '../constants/advisor.constants';
import type { RelationshipChange } from '../interfaces/relationship-announcements.interface';
import { NotifyRelationshipChange } from '../use-cases/notify-relationship-change.use-case';

/**
 * One change of a relationship, on the worker, from the row its act wrote on its own transaction (task 121.1). The
 * adapter: it validates the payload and hands it to `NotifyRelationshipChange`, **the job's id as the occurrence** —
 * the outbox row's key, so a redelivered job folds into the notices it opened and a second change of the same kind,
 * another row, opens its own.
 */
@Injectable()
@HandlesJob(RELATIONSHIP_CHANGED)
export class RelationshipChangedHandler implements JobHandler {
  constructor(private readonly notify: NotifyRelationshipChange) {}

  async handle(payload: Record<string, unknown>, context: JobContext): Promise<void> {
    await this.notify.execute({ change: changeOf(payload), occurrence: context.jobId });
  }
}

const changeOf = (payload: Record<string, unknown>): RelationshipChange => {
  const { relationshipId, firmOrganizationId, clientOrganizationId, notice, expiresOn, daysRemaining } = payload;
  if (
    typeof relationshipId !== 'string' ||
    typeof firmOrganizationId !== 'string' ||
    typeof clientOrganizationId !== 'string' ||
    !isRelationshipNotice(notice) ||
    !(expiresOn === null || isLegalDateValue(expiresOn)) ||
    typeof daysRemaining !== 'number' ||
    !Number.isSafeInteger(daysRemaining) ||
    daysRemaining < 0
  ) {
    throw new Error(`${RELATIONSHIP_CHANGED} payload is missing its relationship, its parties, its notice, its last day or its days left.`);
  }
  return { relationshipId, firmOrganizationId, clientOrganizationId, notice, expiresOn, daysRemaining };
};

const isLegalDateValue = (value: unknown): value is LegalDate => {
  if (typeof value !== 'object' || value === null) return false;
  const { date, timezone } = value as Record<string, unknown>;
  return typeof date === 'string' && typeof timezone === 'string' && isLegalDate({ date, timezone });
};

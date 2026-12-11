import { Injectable, Logger } from '@nestjs/common';
import { FACTOR_SET_CHANGED, type FactorSetChanged } from '@api/contracts/latest-factor-set.port';
import { HandlesJob, type JobHandler } from '@api/infrastructure/queue/job-handler';
import { ENERGY_WORKSHEET } from '../constants/help-download.constants';
import { KeepWorksheetInStep } from '../use-cases/keep-worksheet-in-step.use-case';

/**
 * A factor set's schedule changed, on the worker, from the outbox (task 266; `architecture.md` §12.5.6's task-266 row
 * (a)): `ConfigurationPublisher` writes the row on the transaction of every publication, window opened and revert of an
 * `emission_factor_set`, and this keeps S-32's energy worksheet computing with the latest window. **The adapter and
 * nothing more**: it validates the payload, leaves a country the worksheet does not follow alone, and hands the rest to
 * `KeepWorksheetInStep` — whose refusal, where a concurrent keeping published first, is thrown for the job to retry.
 */
@Injectable()
@HandlesJob(FACTOR_SET_CHANGED)
export class FactorSetChangedHandler implements JobHandler {
  private readonly logger = new Logger(FactorSetChangedHandler.name);

  constructor(private readonly keepWorksheetInStep: KeepWorksheetInStep) {}

  async handle(payload: Record<string, unknown>): Promise<void> {
    const { scope } = readEvent(payload);
    if (scope !== ENERGY_WORKSHEET.COUNTRY) return;
    const kept = await this.keepWorksheetInStep.execute();
    this.logger.log(`The energy worksheet after ${FACTOR_SET_CHANGED} for ${scope}: ${kept.outcome}`);
  }
}

/** Validated rather than asserted over: a payload is data that crossed a process boundary. */
function readEvent(payload: Record<string, unknown>): FactorSetChanged {
  const { scope } = payload;
  if (typeof scope !== 'string' || scope === '') throw new Error(`${FACTOR_SET_CHANGED} payload is missing its scope.`);
  return { scope };
}

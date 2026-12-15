import { DomainError } from '@api/app/filters/domain.error';
import { ProblemType, type ProblemTypeSlug } from '@api/app/filters/problem-types';

/**
 * A-06's period is not one (task 69; row (5)): an end that is not a calendar date, one end without the other, or a start
 * after the end.
 */
export class MetricsPeriodInvalidError extends DomainError {
  readonly problemType: ProblemTypeSlug = ProblemType.ValidationFailed;
  readonly status = 400;

  constructor() {
    super('platform.metrics.period_invalid');
  }
}

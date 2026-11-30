import { DEFAULT_PERIOD_DAYS } from '../constants/adoption-metrics.constants';

/** A-06's period: two calendar days, inclusive, reckoned in Chișinău (row (5)). */
export interface MetricsPeriod {
  readonly from: string;
  readonly to: string;
}

const DAY_MS = 86_400_000;
const isCalendarDate = (value: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const daysBefore = (date: string, days: number): string =>
  new Date(new Date(`${date}T00:00:00Z`).getTime() - days * DAY_MS).toISOString().slice(0, 10);

/**
 * The period asked for, or the rolling 90 days ending `today` where neither end is given, or `null` where it is not a
 * period (task 69; §12.5.6's task-69 row (5)): an end that is not a calendar date, one end without the other, or a
 * start after the end. `today` is the caller's, in Chișinău, so the window is a pure function of its inputs.
 */
export function metricsPeriodOf(input: {
  readonly from: string | undefined;
  readonly to: string | undefined;
  readonly today: string;
}): MetricsPeriod | null {
  if (input.from === undefined && input.to === undefined) {
    return { from: daysBefore(input.today, DEFAULT_PERIOD_DAYS - 1), to: input.today };
  }
  if (input.from === undefined || input.to === undefined) return null;
  if (!isCalendarDate(input.from) || !isCalendarDate(input.to) || input.from > input.to) return null;
  return { from: input.from, to: input.to };
}

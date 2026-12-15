import { calendarDaysBefore } from '@api/contracts/types/time';

/** An article and its readings over the window, as the store sums them. */
export interface CountedReading {
  readonly key: string;
  readonly readings: number;
}

/**
 * The first day *Asked most this month* counts (task 230; §12.5.6's task-230 row (3)): today and the days before it,
 * `days` in all. `today` is the caller's, in Chișinău, so the window is a pure function of its inputs.
 */
export const mostReadFrom = (input: { readonly today: string; readonly days: number }): string =>
  calendarDaysBefore({ date: input.today, days: input.days - 1 });

/**
 * The articles read most, most first, at most `limit` (row (3)) — **only articles of the library given**, so one no longer
 * in force is left out whatever its count, and **ties keep the library's order**, the order its editors set. An article
 * with no reading in the window is not listed, so a library nobody has read answers none.
 */
export function mostRead<Article extends { readonly key: string }>(input: {
  readonly counted: readonly CountedReading[];
  readonly library: readonly Article[];
  readonly limit: number;
}): Article[] {
  const readings = new Map(input.counted.map((row) => [row.key, row.readings]));
  return input.library
    .map((article, order) => ({ article, order, readings: readings.get(article.key) ?? 0 }))
    .filter((entry) => entry.readings > 0)
    .sort((a, b) => b.readings - a.readings || a.order - b.order)
    .slice(0, input.limit)
    .map((entry) => entry.article);
}

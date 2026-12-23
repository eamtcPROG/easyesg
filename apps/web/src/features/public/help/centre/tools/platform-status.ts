import { SUPPORT_TIME_ZONE } from '@/i18n/formats';
import { todayIn } from '@/lib/legal-date';

/**
 * What S-32's *Platform status* card says of time (task 233; `architecture.md` §12.5.6's task-233 row (4), (7)) — pure,
 * so its edge is a unit spec: counted in Chișinău, where the platform's operators publish, whatever the reader's zone.
 * Whether announced maintenance is under way is the contract's, because A-24 previews the same card.
 */

/** When the status in force was published, as the line names it: the time where that was today, the day otherwise. */
export const PUBLISHED_DAY = { TODAY: 'today', EARLIER: 'earlier' } as const;

export type PublishedDay = (typeof PUBLISHED_DAY)[keyof typeof PUBLISHED_DAY];

export const publishedDayOf = (input: { readonly publishedAt: Date; readonly now: Date }): PublishedDay =>
  todayIn(SUPPORT_TIME_ZONE, input.publishedAt) === todayIn(SUPPORT_TIME_ZONE, input.now)
    ? PUBLISHED_DAY.TODAY
    : PUBLISHED_DAY.EARLIER;

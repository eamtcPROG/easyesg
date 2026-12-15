import { SUPPORT_TIME_ZONE } from '@/i18n/formats';
import { todayIn } from '@/lib/legal-date';

/**
 * What S-32's *Platform status* card says of time (task 233; `architecture.md` §12.5.6's task-233 row (4), (7)) — pure,
 * so each edge is a unit spec. Both are counted in Chișinău, where the platform's operators publish and its maintenance
 * is kept, whatever the reader's zone.
 */

/** When the status in force was published, as the line names it: the time where that was today, the day otherwise. */
export const PUBLISHED_DAY = { TODAY: 'today', EARLIER: 'earlier' } as const;

export type PublishedDay = (typeof PUBLISHED_DAY)[keyof typeof PUBLISHED_DAY];

export const publishedDayOf = (input: { readonly publishedAt: Date; readonly now: Date }): PublishedDay =>
  todayIn(SUPPORT_TIME_ZONE, input.publishedAt) === todayIn(SUPPORT_TIME_ZONE, input.now)
    ? PUBLISHED_DAY.TODAY
    : PUBLISHED_DAY.EARLIER;

/** Whether a window the api still serves — one not yet ended — is still to come or under way. */
export const MAINTENANCE_PHASE = { PLANNED: 'planned', UNDER_WAY: 'ongoing' } as const;

export type MaintenancePhase = (typeof MAINTENANCE_PHASE)[keyof typeof MAINTENANCE_PHASE];

export const maintenancePhaseOf = (input: { readonly startsAt: Date; readonly now: Date }): MaintenancePhase =>
  input.startsAt.getTime() <= input.now.getTime() ? MAINTENANCE_PHASE.UNDER_WAY : MAINTENANCE_PHASE.PLANNED;

import type { SupportChannel } from '@easyesg/contracts';
import { getFormatter, getTranslations } from 'next-intl/server';
import { replyWithinOf, weekdayRunsOf } from './support-promise';

/**
 * The words of support's promise (task 228; `architecture.md` §12.5.6's task-227 row (5)): its hours — *Mon–Fri,
 * 09:00–18:00* — alone and with their zone, and its reply-within — *one working day*. **Read by S-32's two cards and
 * S-34's**, so in the help's `shared/` on the admission test, and worded on the server, where the channel is read.
 */
export const SUPPORT_MESSAGES = 'help.support';

/** 1 January 2024 was a Monday, so ISO weekday `n` is the `n`th of that January — a reference day, never shown. */
const referenceDay = (isoWeekday: number): Date => new Date(Date.UTC(2024, 0, isoWeekday));

/** A wall-clock `HH:MM` as that time on 1 January 1970 in UTC, which the `wallClock` format writes back unmoved. */
const wallClockInstant = (wallClock: string): Date => {
  const [hours, minutes] = wallClock.split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, hours, minutes));
};

export interface SupportWords {
  /** The working days and hours — *Mon–Fri, 09:00–18:00*. */
  readonly hours: string;
  /** The same, with the zone they are kept in — *Mon–Fri, 09:00–18:00, Chișinău time*. */
  readonly hoursInZone: string;
  /** The label beside `hours` where a row names the zone instead — *Office hours, Chișinău time*. */
  readonly hoursLabel: string;
  /** The reply-within, to be placed in a sentence — *one working day*, *4 working hours*. */
  readonly within: string;
}

export async function supportWordsOf(channel: SupportChannel): Promise<SupportWords> {
  const [t, format] = await Promise.all([getTranslations(SUPPORT_MESSAGES), getFormatter()]);
  const dayName = (isoWeekday: number): string => format.dateTime(referenceDay(isoWeekday), 'weekdayName');
  const days = format.list(
    weekdayRunsOf(channel.workingDays).map((run) =>
      run.from === run.to ? dayName(run.from) : t('dayRange', { from: dayName(run.from), to: dayName(run.to) }),
    ),
  );
  const hours = t('hours', {
    days,
    opens: format.dateTime(wallClockInstant(channel.opensAt), 'wallClock'),
    closes: format.dateTime(wallClockInstant(channel.closesAt), 'wallClock'),
  });
  return {
    hours,
    hoursInZone: t('inZone', { hours }),
    hoursLabel: t('hoursLabel'),
    within: t('within', replyWithinOf(channel)),
  };
}

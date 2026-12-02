import { instantOfWallClock } from '@easyesg/i18n';
import { calendarDaysBefore } from '@api/contracts/types/time';
import { SUPPORT_TIMEZONE } from '../constants/support.constants';
import { MEDIAN_REPLY_WINDOW_DAYS, medianReply } from '../domain/median-reply';
import type { SupportChannel } from '../domain/support-channel';
import type { SupportRequestStore } from '../interfaces/support-request-store.interface';

/**
 * S-34's median reply time (task 239; `architecture.md` §12.5.6's task-239 row (3)): the requests first answered since
 * the start of the window's first day in Chișinău — today and the 29 before, `today` being the caller's — measured in the
 * working minutes of the channel in force, or `null` below five.
 */
export class ReadMedianReply {
  constructor(private readonly store: Pick<SupportRequestStore, 'answeredSince'>) {}

  async execute(query: { readonly channel: SupportChannel; readonly today: string }): Promise<number | null> {
    const first = calendarDaysBefore({ date: query.today, days: MEDIAN_REPLY_WINDOW_DAYS - 1 });
    const since = instantOfWallClock({ day: first, minutes: 0, timeZone: SUPPORT_TIMEZONE });
    const answered = await this.store.answeredSince({ since });
    return medianReply({ channel: query.channel, answered });
  }
}

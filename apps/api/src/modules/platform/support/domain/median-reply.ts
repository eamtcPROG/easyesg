import type { AnsweredRequest } from '../models/support-request-status.model';
import type { SupportChannel } from './support-channel';
import { workingMinutesBetween } from './working-minutes';

/** How many requests answered in the window the median needs before it is shown (the owner's answer; task 239). */
export const MEDIAN_REPLY_SHOWN_FROM = 5;

/** The days the median is taken over — Chișinău's today and the 29 before, A-23's window (task 239). */
export const MEDIAN_REPLY_WINDOW_DAYS = 30;

/**
 * S-34's median reply time (task 239; `architecture.md` §12.5.6's task-239 row (3)): each request's working minutes from
 * its sending to its first answer, on the channel's calendar, and their middle value — the two middle ones' mean for an
 * even count — rounded to the minute. **`null` below five requests**, so one slow reply is never the figure a reader is
 * shown.
 */
export const medianReply = (input: {
  readonly channel: SupportChannel;
  readonly answered: readonly AnsweredRequest[];
}): number | null => {
  if (input.answered.length < MEDIAN_REPLY_SHOWN_FROM) return null;
  const minutes = input.answered
    .map((request) => workingMinutesBetween({ channel: input.channel, from: request.sentAt, to: request.firstAnsweredAt }))
    .sort((a, b) => a - b);
  const middle = Math.floor(minutes.length / 2);
  const median = minutes.length % 2 === 1 ? minutes[middle] : (minutes[middle - 1] + minutes[middle]) / 2;
  return Math.round(median);
};

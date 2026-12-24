import type { formats } from '@/i18n/formats';

type DateTimeFormatName = keyof typeof formats.dateTime;

/**
 * When a notice reached the reader, in words (tasks 50.2.1, 50.2.2) — the commerce artboard's *"Today 09:02"* for a
 * notice from today, and the date with its time otherwise.
 *
 * **Worded in the browser**: the panel's list is fetched after the bell is pressed and never server-rendered, so no server
 * and browser can disagree over *today*, and the formatter carries the configured timezone, so it is the configured day
 * rather than the device's (§12.5.6's task-50.2 row (5)). S-26 groups its notices under each day's own heading since
 * task 289, so there a notice says its time alone and this is the panel's.
 *
 * The formatter and the phrase are injected, so the rule is a spec rather than a render. The format names are
 * `i18n/formats.ts`'s own keys, so a renamed format fails here rather than formatting with next-intl's fallback.
 */
export interface NoticeDateFormatter {
  dateTime(value: Date, format: DateTimeFormatName): string;
}

export const receivedLabel = (input: {
  readonly receivedAt: Date;
  readonly now: Date;
  readonly format: NoticeDateFormatter;
  /** The catalogue's "Today, {time}". */
  readonly today: (time: string) => string;
}): string =>
  input.format.dateTime(input.receivedAt, 'short') === input.format.dateTime(input.now, 'short')
    ? input.today(input.format.dateTime(input.receivedAt, 'clock'))
    : input.format.dateTime(input.receivedAt, 'stamp');

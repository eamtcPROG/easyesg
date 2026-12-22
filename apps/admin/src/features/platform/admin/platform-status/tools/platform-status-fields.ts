import type { PlatformState, PlatformStatusRecord, PublishPlatformStatusRequest } from '@easyesg/contracts';
import { LOCALES, instantOfWallClock, wallClockOf } from '@easyesg/i18n';
import { CONSOLE_TIME_ZONE } from '~/i18n';

/**
 * A-24's fields as the form holds them, and the publication they make (task 233; `architecture.md` §12.5.6's task-233
 * row) — pure, so each conversion is a unit spec.
 *
 * **The window is typed in Chișinău time** (row (4)): a day and a 24-hour time each for its start and its end, turned
 * into the instants the wire carries by `@easyesg/i18n`'s one wall-clock rule, so an operator travelling with a laptop
 * set to another zone still announces the hours readers are shown.
 */
export interface PlatformStatusFields {
  /** `null` only where nothing readable was in force — a radio group has no *nothing chosen* to return to. */
  readonly state: PlatformState | null;
  readonly ro: string;
  readonly en: string;
  readonly ru: string;
  readonly announce: boolean;
  readonly startDay: string;
  readonly startTime: string;
  readonly endDay: string;
  readonly endTime: string;
}

const pad = (value: number): string => String(value).padStart(2, '0');

/** Minutes past midnight as `HH:MM`. */
const timeOf = (minutes: number): string => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** `HH:MM` as minutes past midnight, or `null` for anything else. */
export const minutesOf = (time: string): number | null => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/u.exec(time);
  return match === null ? null : Number(match[1]) * 60 + Number(match[2]);
};

const wallClockFields = (instant: number): { readonly day: string; readonly time: string } => {
  const { day, minutes } = wallClockOf({ instant: new Date(instant), timeZone: CONSOLE_TIME_ZONE });
  return { day, time: timeOf(minutes) };
};

export const platformStatusFieldsOf = (record: PlatformStatusRecord): PlatformStatusFields => {
  const start = record.maintenance === null ? null : wallClockFields(record.maintenance.startsAt);
  const end = record.maintenance === null ? null : wallClockFields(record.maintenance.endsAt);
  return {
    state: record.state,
    ro: record.messages.ro ?? '',
    en: record.messages.en ?? '',
    ru: record.messages.ru ?? '',
    announce: record.maintenance !== null,
    startDay: start?.day ?? '',
    startTime: start?.time ?? '',
    endDay: end?.day ?? '',
    endTime: end?.time ?? '',
  };
};

/** The instant a day and a time typed on A-24 name in Chișinău. Its caller has checked both before it asks. */
export const instantOf = ({ day, time }: { readonly day: string; readonly time: string }): number =>
  instantOfWallClock({ day, minutes: minutesOf(time) ?? 0, timeZone: CONSOLE_TIME_ZONE }).getTime();

/**
 * The publication the fields make: each message trimmed and a blank one left out, as the api stores them, and the
 * window only where it is announced. What the fields may say is the api's to judge.
 */
export const publicationRequestOf = ({
  fields,
  revision,
}: {
  readonly fields: PlatformStatusFields & { readonly state: PlatformState };
  readonly revision: number;
}): PublishPlatformStatusRequest => {
  const messages = Object.fromEntries(
    LOCALES.flatMap((locale) => {
      const text = fields[locale].trim();
      return text === '' ? [] : [[locale, text]];
    }),
  );
  return {
    state: fields.state,
    messages,
    maintenance: fields.announce
      ? {
          startsAt: instantOf({ day: fields.startDay, time: fields.startTime }),
          endsAt: instantOf({ day: fields.endDay, time: fields.endTime }),
        }
      : null,
    revision,
  };
};

/** Characters as a reader counts them — the api's 500 is in characters, not UTF-16 units. */
export const characterCount = (text: string): number => [...text.trim()].length;

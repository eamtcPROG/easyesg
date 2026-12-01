import { LOCALES, type Locale, SOURCE_LOCALE } from '@easyesg/i18n';
import { PLATFORM_STATUS_MESSAGE_MAX_LENGTH } from '../constants/platform-status.constants';

/**
 * The platform's status as an operator publishes it on A-24 and S-32's card reports it (task 233; `architecture.md`
 * §12.5.6's task-233 row). **An operator's statement, not a measurement**: nothing here reads a health check, which the
 * task-227 row (10) declined until NFR-93's heartbeat exists.
 */

/** What the platform is doing, as the card's headline says it (row (1)). Maintenance is a window, never a state. */
export const PLATFORM_STATE = {
  OPERATIONAL: 'operational',
  DEGRADED: 'degraded',
  OUTAGE: 'outage',
} as const;

export type PlatformState = (typeof PLATFORM_STATE)[keyof typeof PLATFORM_STATE];

export const isPlatformState = (value: unknown): value is PlatformState =>
  (Object.values(PLATFORM_STATE) as readonly unknown[]).includes(value);

/** Planned maintenance: one window, two instants (row (4)). */
export interface MaintenanceWindow {
  readonly startsAt: Date;
  readonly endsAt: Date;
}

/**
 * The operator's message, one text per language written — **Romanian whenever any is** (row (3)). An empty record is
 * no message.
 */
export type StatusMessages = Readonly<Partial<Record<Locale, string>>>;

export interface PlatformStatus {
  readonly state: PlatformState;
  readonly messages: StatusMessages;
  readonly maintenance: MaintenanceWindow | null;
}

/**
 * Why a status cannot be published — the first, in the order A-24 lays its fields out. One vocabulary for the console's
 * refusal and the store's, so what A-24 refuses and what the seed loader refuses cannot differ (A-21's shape).
 */
export const PLATFORM_STATUS_FAULT = {
  STATE_UNKNOWN: 'state_unknown',
  MESSAGE_SOURCE_MISSING: 'message_source_missing',
  MESSAGE_TOO_LONG: 'message_too_long',
  MAINTENANCE_ORDER: 'maintenance_order',
  /**
   * A window already over when it is published — A-24's alone (row (4)), since judging it needs the clock and the store
   * keeps a past window harmlessly, S-32 showing it no longer. `platformStatusFault` never answers it.
   */
  MAINTENANCE_OVER: 'maintenance_over',
} as const;

export type PlatformStatusFault = (typeof PLATFORM_STATUS_FAULT)[keyof typeof PLATFORM_STATUS_FAULT];

/** Each message trimmed, and a language whose message is blank dropped — what is stored and what is compared. */
export const trimmedMessages = (messages: StatusMessages): StatusMessages =>
  Object.fromEntries(
    LOCALES.flatMap((locale) => {
      const text = messages[locale]?.trim() ?? '';
      return text === '' ? [] : [[locale, text]];
    }),
  );

/** The first fault of a status whose messages are trimmed, or `null`. */
export const platformStatusFault = (status: PlatformStatus): PlatformStatusFault | null => {
  if (!isPlatformState(status.state)) return PLATFORM_STATUS_FAULT.STATE_UNKNOWN;
  const written = LOCALES.filter((locale) => status.messages[locale] !== undefined);
  if (written.length > 0 && !written.includes(SOURCE_LOCALE)) return PLATFORM_STATUS_FAULT.MESSAGE_SOURCE_MISSING;
  if (written.some((locale) => [...(status.messages[locale] ?? '')].length > PLATFORM_STATUS_MESSAGE_MAX_LENGTH)) {
    return PLATFORM_STATUS_FAULT.MESSAGE_TOO_LONG;
  }
  const window = status.maintenance;
  if (window !== null && window.endsAt.getTime() <= window.startsAt.getTime()) {
    return PLATFORM_STATUS_FAULT.MAINTENANCE_ORDER;
  }
  return null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isInstant = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value);

/** The payload's messages, or `null` where any is not text or names a language the platform does not publish in. */
const messagesOf = (value: unknown): StatusMessages | null => {
  if (value === null || value === undefined) return {};
  if (!isRecord(value)) return null;
  const entries = Object.entries(value);
  if (!entries.every(([locale, text]) => (LOCALES as readonly string[]).includes(locale) && typeof text === 'string')) {
    return null;
  }
  return trimmedMessages(value);
};

/** The payload's window — epoch milliseconds in the store — or `undefined` where it is malformed. */
const maintenanceOf = (value: unknown): MaintenanceWindow | null | undefined => {
  if (value === null || value === undefined) return null;
  if (!isRecord(value) || !isInstant(value.startsAt) || !isInstant(value.endsAt)) return undefined;
  return { startsAt: new Date(value.startsAt), endsAt: new Date(value.endsAt) };
};

/**
 * A payload read as a status, or `null` — **read whole or not at all** (row (2)): a status whose message or window
 * could not be read is no status, since a card stating half of one could say the platform is fine while an operator
 * wrote that it is not.
 */
export const readPlatformStatus = (payload: unknown): PlatformStatus | null => {
  if (!isRecord(payload) || !isPlatformState(payload.state)) return null;
  const messages = messagesOf(payload.message);
  const maintenance = maintenanceOf(payload.maintenance);
  if (messages === null || maintenance === undefined) return null;
  const status = { state: payload.state, messages, maintenance };
  return platformStatusFault(status) === null ? status : null;
};

/** The kind's publication rule — the store refuses what `readPlatformStatus` would not read. */
export const platformStatusRefusal = (payload: unknown): string | null =>
  readPlatformStatus(payload) === null
    ? 'a platform status read whole: a state of operational, degraded or outage; a message per language, Romanian ' +
      `whenever any, each at most ${PLATFORM_STATUS_MESSAGE_MAX_LENGTH} characters; at most one maintenance window ` +
      'ending after it starts, its instants epoch milliseconds'
    : null;

/** The payload a status is stored as — instants as epoch milliseconds, no message as `null`. */
export const platformStatusPayload = (status: PlatformStatus): Record<string, unknown> => ({
  state: status.state,
  message: Object.keys(status.messages).length === 0 ? null : { ...status.messages },
  maintenance:
    status.maintenance === null
      ? null
      : { startsAt: status.maintenance.startsAt.getTime(), endsAt: status.maintenance.endsAt.getTime() },
});

/** Whether two statuses say the same thing — a save identical to what is in force is refused, not recorded. */
export const platformStatusesAreEqual = ({ a, b }: { readonly a: PlatformStatus; readonly b: PlatformStatus }) =>
  JSON.stringify(platformStatusPayload(a)) === JSON.stringify(platformStatusPayload(b));

/**
 * The message as a reader of `locale` is served it: their own language's where one was written, Romanian's otherwise,
 * with the language it is in, so the page can mark a fallback (row (3)); `null` where there is none.
 */
export const messageFor = ({
  messages,
  locale,
}: {
  readonly messages: StatusMessages;
  readonly locale: Locale;
}): { readonly text: string; readonly locale: Locale } | null => {
  const own = messages[locale];
  if (own !== undefined) return { text: own, locale };
  const source = messages[SOURCE_LOCALE];
  return source === undefined ? null : { text: source, locale: SOURCE_LOCALE };
};

/** The window while it has not ended — S-32 says nothing of maintenance that is over (row (4)). */
export const maintenanceShown = (window: MaintenanceWindow | null, now: Date): MaintenanceWindow | null =>
  window !== null && window.endsAt.getTime() > now.getTime() ? window : null;

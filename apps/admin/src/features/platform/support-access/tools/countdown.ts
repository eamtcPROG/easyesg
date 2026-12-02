/**
 * UX-124's countdown (task 67.9) — whole minutes left before a grant's 60 minutes run out, **rounded up**, so the
 * last minute reads *1 minute left* rather than *0* while the grant still admits a read, and a grant just
 * expired reads 0 and never a negative number.
 *
 * The instants are the api's (`expiresAt`) and the reader's clock; the api is what ends access, at its own
 * instant, so a clock that drifts shows a countdown that is slightly wrong and never a read that is admitted late.
 */
const MINUTE_MS = 60 * 1000;

export const minutesLeft = (input: { readonly expiresAt: number; readonly now: number }): number =>
  Math.max(0, Math.ceil((input.expiresAt - input.now) / MINUTE_MS));

/**
 * The countdown's unit (task 238): a grant given with a request to support runs 24 hours, which read as minutes is a
 * four-digit number nobody can take in — so past two hours it counts whole hours, rounded up like the minutes.
 */
export const COUNTDOWN_UNIT = { MINUTES: 'minutes', HOURS: 'hours' } as const;

export type CountdownUnit = (typeof COUNTDOWN_UNIT)[keyof typeof COUNTDOWN_UNIT];

const HOURS_FROM_MINUTES = 120;
const MINUTES_IN_HOUR = 60;

export const countdownOf = (input: {
  readonly expiresAt: number;
  readonly now: number;
}): { readonly unit: CountdownUnit; readonly value: number } => {
  const minutes = minutesLeft(input);
  return minutes > HOURS_FROM_MINUTES
    ? { unit: COUNTDOWN_UNIT.HOURS, value: Math.ceil(minutes / MINUTES_IN_HOUR) }
    : { unit: COUNTDOWN_UNIT.MINUTES, value: minutes };
};

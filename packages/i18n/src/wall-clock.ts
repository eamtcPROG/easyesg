/**
 * A wall-clock time in an IANA zone as the instant it names, and an instant as that zone's wall clock (task 233) —
 * **arithmetic over the zone's offset, not a format**, `roundHalfUp`'s standing in this package: nothing here writes a
 * string a reader sees. Two readers, so one copy: the api's expected reply counts support's hours on Chișinău's clock
 * (task 228), and A-24 turns the maintenance window an operator types in Chișinău time into the instants the wire
 * carries (`architecture.md` §12.5.6's task-233 row (4)).
 *
 * `Temporal` is the API this wants, and Node 26.7.0 does not have it (`apps/web/src/lib/legal-date.ts` records the
 * check); until it does, the zone's offset is read from `Intl.DateTimeFormat`'s parts, the platform's one source of zone
 * data.
 */

/** A calendar day `YYYY-MM-DD` and the minutes past its midnight, on one zone's wall clock. */
export interface WallClock {
  readonly day: string;
  readonly minutes: number;
}

const partsIn = (timeZone: string, instant: number) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find((p) => p.type === type)?.value ?? '';
  return { year: part('year'), month: part('month'), day: part('day'), hour: part('hour'), minute: part('minute') };
};

/** How far the zone's wall clock runs ahead of UTC at `instant`, in milliseconds — seconds dropped, as the clock's. */
const offsetAt = (timeZone: string, instant: number): number => {
  const p = partsIn(timeZone, instant);
  const wall = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  return wall - Math.floor(instant / 60_000) * 60_000;
};

/**
 * The instant a wall-clock time names in `timeZone` — the offset read at a first guess, then read again where the guess
 * crossed a clock change. `minutes` may be 1,440, the next midnight. A time the clock skips in spring names the instant
 * an hour on; one it repeats in autumn names the later of the two.
 */
export const instantOfWallClock = (input: WallClock & { readonly timeZone: string }): Date => {
  const wall = Date.parse(`${input.day}T00:00:00Z`) + input.minutes * 60_000;
  const guess = wall - offsetAt(input.timeZone, wall);
  return new Date(wall - offsetAt(input.timeZone, guess));
};

/** The wall clock `instant` shows in `timeZone`, to the minute. */
export const wallClockOf = (input: { readonly instant: Date; readonly timeZone: string }): WallClock => {
  const p = partsIn(input.timeZone, input.instant.getTime());
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
};

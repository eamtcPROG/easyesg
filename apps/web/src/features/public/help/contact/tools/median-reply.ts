/**
 * S-34's median reply time as a person reads it (task 239; `architecture.md` §12.5.6's task-239 row (6)): the api serves
 * whole working minutes, and the card says them in hours and minutes — *4 h 20 min* — leaving out a part that is
 * nothing, so an hour exactly reads *1 h* and a quarter of one *15 min*.
 */
export const MEDIAN_SHAPE = { BOTH: 'both', HOURS: 'hours', MINUTES: 'minutes' } as const;

export type MedianShape = (typeof MEDIAN_SHAPE)[keyof typeof MEDIAN_SHAPE];

const MINUTES_IN_AN_HOUR = 60;

export const medianPartsOf = (
  workingMinutes: number,
): { readonly shape: MedianShape; readonly hours: number; readonly minutes: number } => {
  const hours = Math.floor(workingMinutes / MINUTES_IN_AN_HOUR);
  const minutes = workingMinutes % MINUTES_IN_AN_HOUR;
  if (hours === 0) return { shape: MEDIAN_SHAPE.MINUTES, hours, minutes };
  return { shape: minutes === 0 ? MEDIAN_SHAPE.HOURS : MEDIAN_SHAPE.BOTH, hours, minutes };
};

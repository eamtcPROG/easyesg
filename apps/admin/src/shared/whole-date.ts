/**
 * A date that stays on one line (task 294) — `22 dec. 2026, 20:01` may break after its comma and nowhere else, so in a
 * narrow column the time stands beneath the date rather than the year beneath the month.
 *
 * **On the words the formatter gave**, which hold the only spaces there are to join; the comma is where the console's
 * `stamp` format puts the time, and a date with no time has none and joins whole.
 *
 * **In `shared/` on that folder's admission test**: both contexts' tables hold moments.
 */
export const wholeDate = (words: string): string => {
  const [date, ...time] = words.split(', ');
  return [date.replaceAll(' ', '\u00a0'), ...time].join(', ');
};

/** A date with no time where the column is narrower than it: the day keeps its month, and the year may stand beneath. */
export const dayWithMonth = (words: string): string => words.replace(' ', '\u00a0');

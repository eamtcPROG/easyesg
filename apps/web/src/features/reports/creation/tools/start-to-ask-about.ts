/**
 * The first day to ask the versions of, or `null` while there is none (task 312).
 *
 * **A year being typed is not a day yet.** A browser's date field reports `0002-01-01`, `0020-…` and `0202-…` on the way
 * to 2026, each a well-formed day of a year no version was in force in — three requests, and *could not be read* flashing
 * under the reader's hand. So a day counts once its year has its four digits.
 */
const DAY_OF_A_WHOLE_YEAR = /^[1-9]\d{3}-\d{2}-\d{2}$/u;

export const startToAskAbout = (start: string): string | null => (DAY_OF_A_WHOLE_YEAR.test(start) ? start : null);

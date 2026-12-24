/** What *Try a question* accepts in its one box: whole kilowatt-hours, as digits. */
const MOST_DIGITS = 9;

/** The digits of what was typed or pasted, separators and letters dropped, and no longer than the picture can hold. */
export function digitsOf(typed: string): string {
  return typed.replace(/\D/gu, '').slice(0, MOST_DIGITS);
}

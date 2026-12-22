import { FIGURE_TREND, type FigureTrend } from '@easyesg/ui';

/**
 * One figure against another as a share of the first — C3's target against its base year (task 79.3), and an emission
 * against last year's (task 290). One calculation, so the two cannot round or refuse differently.
 *
 * **Binary arithmetic by design**: the answer is a percentage a reader glances at, rounded where it is worded, and never
 * stored, summed or exported. The figures themselves stay the decimals the api serves.
 */
export function relativeChange(input: { readonly base: string | null; readonly later: string | null }): string | null {
  const base = figure(input.base);
  const later = figure(input.later);
  if (base === null || later === null || base === 0) return null;
  const change = later / base - 1;
  return Math.abs(change) < NEGLIGIBLE ? '0' : String(change);
}

/**
 * A change as the figure tile says it: which way, how much, and to how many decimals of the percent. Whole percents,
 * and two decimals under one — *Up 0%* would say that a figure which moved did not.
 */
export function changeWords(change: string): {
  readonly trend: FigureTrend;
  readonly size: string;
  readonly places: number;
} {
  const value = Number(change);
  const size = change.startsWith('-') ? change.slice(1) : change;
  if (value === 0) return { trend: FIGURE_TREND.LEVEL, size, places: 0 };
  return {
    trend: value > 0 ? FIGURE_TREND.UP : FIGURE_TREND.DOWN,
    size,
    places: Math.abs(value) < ONE_PERCENT ? 2 : 0,
  };
}

/**
 * Below this a change is no change: `String` writes a smaller fraction in exponent notation, which no decimal reader
 * takes, and a millionth of a percent is not a movement anyone reports.
 */
const NEGLIGIBLE = 1e-9;

const ONE_PERCENT = 0.01;

/** A stated figure as a number, or `null` for nothing stated or nothing a number can be read from. */
function figure(text: string | null): number | null {
  if (text === null || text.trim() === '') return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

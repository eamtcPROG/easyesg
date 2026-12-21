/**
 * Which way a figure moved since last year (task 286) — the Key figure's arrow, which repeats what the caller's words
 * beside it say.
 *
 * In a directive-free module, this package's rule for a vocabulary.
 */
export const FIGURE_TREND = {
  UP: 'up',
  DOWN: 'down',
  LEVEL: 'level',
} as const;

export type FigureTrend = (typeof FIGURE_TREND)[keyof typeof FIGURE_TREND];

/**
 * Which of UC-34's forms is open in B3's computed figure (task 39.3) — here rather than beside the control because the
 * forms are fetched when one opens (task 276.1), and a vocabulary declared with them would be fetched with them.
 */
export const FIGURE_FORM = { OVERRIDE: 'override', EXPLAIN: 'explain' } as const;

export type FigureForm = (typeof FIGURE_FORM)[keyof typeof FIGURE_FORM];

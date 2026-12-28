/** The three answers *Try a question* lets a visitor give, which are the three the report takes: a figure, a zero, a gap. */
export const TRIAL_ANSWER = {
  NUMBER: 'number',
  ZERO: 'zero',
  GAP: 'gap',
} as const;

export type TrialAnswer = (typeof TRIAL_ANSWER)[keyof typeof TRIAL_ANSWER];

export const TRIAL_ANSWERS = Object.values(TRIAL_ANSWER);

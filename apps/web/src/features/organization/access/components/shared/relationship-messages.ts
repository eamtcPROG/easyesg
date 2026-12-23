import { ACCESS_MESSAGES } from './access-messages';

/**
 * What a firm's and a monitoring organization's rows say alike (task 289) — who asked and when, the three states, the
 * last day, the row's one control. Declared once, in `shared/`, because the two tables and the two pages say it in one
 * set of words.
 */
export const RELATIONSHIP_MESSAGES = `${ACCESS_MESSAGES}.relationship` as const;

import { ACCESS_TAB } from '../../tools/access-tabs';
import { ACCESS_MESSAGES } from './access-messages';

/**
 * What a firm's page and a monitoring organization's say of themselves while there is nobody to name (task 289) — the
 * document's title, the heading while loading, the state with no access running. One entry a tab that has pages.
 *
 * In `shared/` because the two pages' routes both title themselves from it.
 */
export const RECORD_MESSAGES = {
  [ACCESS_TAB.ADVISORS]: `${ACCESS_MESSAGES}.record.advisors`,
  [ACCESS_TAB.MONITORING]: `${ACCESS_MESSAGES}.record.monitoring`,
} as const;

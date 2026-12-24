import type { RichTranslationValues } from 'use-intl';

/**
 * How a question or an answer stands out in a sentence about it (task 295; the boards draw it a step heavier): the
 * `<named>` tag of the sentences the thresholds' and the verification rules' tables read their conditions as.
 *
 * **In `shared/` on that folder's admission test**: both tables word their conditions with it.
 */
export const NAMED = {
  named: (words) => <span className="font-medium text-[var(--text-default)]">{words}</span>,
} satisfies RichTranslationValues;

import { useFormatter, useTranslations } from 'use-intl';
import { NUMBER_FAULT, twoReadings, type NumberFault } from '../../../tools/editing/typed-decimal';

/**
 * What is wrong with a typed number, in words (NFR-79) — one sentence for the field and for its line in the summary. A
 * number that reads two ways is told both, in the reader's figures.
 *
 * In `shared/` because the shared number field and all three families' summaries say it.
 */
export function useNumberFault(): (input: { readonly fault: NumberFault; readonly text: string }) => string {
  const t = useTranslations('platform.rules.numbers');
  const format = useFormatter();
  return ({ fault, text }) => {
    const readings = fault === NUMBER_FAULT.TWO_WAYS ? twoReadings({ text, format }) : null;
    return readings === null ? t(fault === NUMBER_FAULT.TWO_WAYS ? NUMBER_FAULT.UNREAD : fault) : t(fault, readings);
  };
}

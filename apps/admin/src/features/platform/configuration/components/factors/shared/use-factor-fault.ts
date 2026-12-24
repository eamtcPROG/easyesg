import { useTranslations } from 'use-intl';
import { FACTOR_FAULT, FACTOR_FIELD, type FactorFault } from '../../../tools/factors/factor-faults';
import { useNumberFault } from '../../shared/fields/use-number-fault';
import { FACTOR_MESSAGES } from './factor-messages';

/**
 * What a factor revision lacks, in words (NFR-79) — the same sentence at the field and in the summary's line.
 *
 * In `shared/` because the summary, the revision's own fields and a source's opened row all say it.
 */
export function useFactorFault(): (fault: FactorFault & { readonly overlapped?: number }) => string {
  const t = useTranslations(`${FACTOR_MESSAGES}.faults`);
  const number = useNumberFault();
  return ({ field, fault, unit, text = '', overlapped = 0 }) => {
    if (fault === FACTOR_FAULT.OVERLAPS) return t('overlaps', { revision: overlapped });
    if (fault === FACTOR_FAULT.ENDS_FIRST) return t('endsFirst');
    if (field === FACTOR_FIELD.LABEL) return t('label');
    if (field === FACTOR_FIELD.REFERENCE) return t('reference');
    if (field === FACTOR_FIELD.UNITS && unit === undefined) return t('units');
    return number({ fault, text });
  };
}

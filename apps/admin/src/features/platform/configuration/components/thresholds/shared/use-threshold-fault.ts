import { useTranslations } from 'use-intl';
import { NUMBER_FAULT } from '../../../tools/editing/typed-decimal';
import { THRESHOLD_FIELD, type ThresholdFault } from '../../../tools/thresholds/threshold-faults';
import { useNumberFault } from '../../shared/fields/use-number-fault';
import { THRESHOLD_MESSAGES } from './threshold-messages';

/**
 * What a threshold lacks, in words (NFR-79) — the same sentence at the field and in the summary's line.
 *
 * In `shared/` because the summary over the table and a rule's opened row both say it.
 */
export function useThresholdFault(): (fault: Omit<ThresholdFault, 'rule'>) => string {
  const t = useTranslations(`${THRESHOLD_MESSAGES}.faults`);
  const number = useNumberFault();
  return ({ field, fault, text = '' }) =>
    field === THRESHOLD_FIELD.THRESHOLD && fault !== NUMBER_FAULT.MISSING ? number({ fault, text }) : t(field);
}

import { useTranslations } from 'use-intl';
import { NUMBER_FAULT } from '../../../tools/editing/typed-decimal';
import {
  VERIFICATION_FAULT,
  VERIFICATION_FIELD,
  type VerificationFault,
} from '../../../tools/validation/verification-faults';
import { useNumberFault } from '../../shared/fields/use-number-fault';
import { VERIFICATION_MESSAGES } from './verification-messages';

/**
 * What a verification rule lacks, in words (NFR-79) — the same sentence at the field and in the summary's line.
 *
 * In `shared/` because the summary over the table and a rule's opened row both say it.
 */
export function useVerificationFault(): (fault: Pick<VerificationFault, 'field' | 'fault' | 'text'>) => string {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.faults`);
  const number = useNumberFault();
  return ({ field, fault, text = '' }) => {
    if (fault === VERIFICATION_FAULT.UNFIT) return t('unfit');
    // What may be left out is never missing: only a text that is no number is a weight's fault, or an upper bound's.
    const optional = field === VERIFICATION_FIELD.WEIGHT || field === VERIFICATION_FIELD.MAX;
    return fault !== NUMBER_FAULT.MISSING || optional ? number({ fault, text }) : t(field);
  };
}

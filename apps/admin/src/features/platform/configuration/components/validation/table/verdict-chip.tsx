import { STATUS_MEANING, StatusChip, type StatusMeaning } from '@easyesg/ui';
import { VERDICT, type Verdict } from '@easyesg/validation';
import { useTranslations } from 'use-intl';
import { VERIFICATION_MESSAGES } from '../shared/verification-messages';

/** What each result asks of the organization: something still to fill in, or something to put right. */
const MEANING: Readonly<Record<Verdict, StatusMeaning>> = {
  [VERDICT.MISSING_VALUE]: STATUS_MEANING.ATTENTION,
  [VERDICT.VALUE_INCONSISTENCY]: STATUS_MEANING.PROBLEM,
  [VERDICT.INVALID_URL]: STATUS_MEANING.PROBLEM,
  [VERDICT.ERROR]: STATUS_MEANING.PROBLEM,
};

/** A rule's result as the organization's check will show it, in words (task 295.4). */
export function VerdictChip({ verdict }: { readonly verdict: Verdict }) {
  const t = useTranslations(`${VERIFICATION_MESSAGES}.verdicts`);
  return <StatusChip meaning={MEANING[verdict]}>{t(verdict)}</StatusChip>;
}

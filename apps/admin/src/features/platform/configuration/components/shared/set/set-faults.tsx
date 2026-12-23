import { FormErrorSummary, type FormErrorSummaryItem } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import type { SetActsState } from '../../../tools/editing/set-acts';
import { SET_MESSAGES } from './set-messages';

/**
 * What held a save or a publication back, each entry leading to its field (UX-111; task 295). **It is drawn from what the
 * set lacks now**, so an entry goes as its field is filled in, and the summary with the last of them.
 *
 * In `shared/` because all three families hold an act back with it.
 */
export function SetFaults({
  heldBack,
  items,
}: {
  readonly heldBack: SetActsState['heldBack'];
  readonly items: readonly FormErrorSummaryItem[];
}) {
  const t = useTranslations(SET_MESSAGES);
  return heldBack === null || items.length === 0 ? null : <FormErrorSummary title={t(`faults.${heldBack}`)} items={items} />;
}

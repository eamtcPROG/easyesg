import type { RuleDraft } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'use-intl';
import { SET_MESSAGES } from './set-messages';

/**
 * Whose draft it is and since when — with no name where the account that saved it is no more (task 295). In `shared/`
 * because a set's heading, the question before its draft is given up and a factor revision's card all say it.
 */
export function DraftedBy({ draft }: { readonly draft: Pick<RuleDraft, 'draftedAt' | 'draftedBy'> }) {
  const t = useTranslations(SET_MESSAGES);
  const format = useFormatter();
  const at = format.dateTime(new Date(draft.draftedAt), 'stamp');
  return draft.draftedBy === null ? t('savedAt', { at }) : t('savedBy', { at, who: draft.draftedBy });
}

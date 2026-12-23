import { CONTENT_DRAFT_STATE, type ContentDraftState } from '@easyesg/contracts';
import { STATUS_MEANING, StatusChip } from '@easyesg/ui';
import { useTranslations } from 'use-intl';

const MEANING_OF = {
  [CONTENT_DRAFT_STATE.DRAFT]: STATUS_MEANING.ATTENTION,
  [CONTENT_DRAFT_STATE.IN_REVIEW]: STATUS_MEANING.WAITING,
} as const satisfies Record<ContentDraftState, (typeof STATUS_MEANING)[keyof typeof STATUS_MEANING]>;

const LABEL = {
  [CONTENT_DRAFT_STATE.DRAFT]: 'draft',
  [CONTENT_DRAFT_STATE.IN_REVIEW]: 'inReview',
} as const satisfies Record<ContentDraftState, string>;

/**
 * Where an item's draft stands (task 67.5): being edited, or waiting for review. The word carries it; the colour
 * repeats it. In `shared/` because the list and the editor both draw it.
 */
export function DraftChip({ state }: { readonly state: ContentDraftState }) {
  const t = useTranslations('platform.content.draftState');
  return <StatusChip meaning={MEANING_OF[state]}>{t(LABEL[state])}</StatusChip>;
}

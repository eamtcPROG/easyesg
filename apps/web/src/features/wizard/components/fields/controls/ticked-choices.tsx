'use client';

import type { DisclosureField } from '@easyesg/contracts';
import { TickTiles } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { memberWord } from '../../../tools/answer-words';
import { draftOfMembers, membersOf } from '../../../tools/values';
import { FIELD_MESSAGES } from '../shared/step-messages';

/**
 * A short closed list of several answers, every one on the page as a tile to tick (task 290) — `ChoiceSet`'s other half,
 * which searches a long one. The answer is written the same way: the members, separated by spaces.
 *
 * **What the answer holds that the list does not offer keeps its tile** (task 260), or a member a later list withdrew
 * would leave the answer the first time anything else was ticked.
 */
export function TickedChoices({
  field,
  draft,
  labelledBy,
  describedBy,
  onCommit,
}: {
  readonly field: Pick<DisclosureField, 'options' | 'held'>;
  readonly draft: string;
  readonly labelledBy: string;
  readonly describedBy: string;
  readonly onCommit: (draft: string) => void;
}) {
  const t = useTranslations(FIELD_MESSAGES);
  const chosen = membersOf(draft);
  const members = [...(field.options ?? []), ...(field.held ?? [])].map((option) => option.value);

  return (
    <TickTiles
      labelledBy={labelledBy}
      describedBy={describedBy}
      options={members.map((member) => ({ value: member, label: memberWord({ field, member, unnamed: t('unnamed') }) }))}
      value={chosen}
      onValueChange={(next) => onCommit(draftOfMembers(next))}
      summary={t('chosen', { count: chosen.length, total: members.length })}
      clearLabel={t('clearChosen')}
    />
  );
}

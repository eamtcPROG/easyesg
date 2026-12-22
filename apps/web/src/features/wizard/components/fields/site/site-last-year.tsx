'use client';

import type { DisclosureField } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT } from '@easyesg/ui';
import { Undo2 } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { answerWords } from '../../../tools/answer-words';
import { writeKey } from '../../../tools/autosave-state';
import type { PriorValue } from '../../../tools/comparatives';
import { LAST_YEAR, lastYearOf } from '../../../tools/site-foot';
import { useAutosaveActions } from '../../providers/autosave-context';
import { FIELD_MESSAGES, SITE_MESSAGES } from '../shared/step-messages';

/** Last year's site, in one line (task 292; UX-31, FR-46, FR-47): the same, or what it was and what of it may be used. */
export function SiteLastYear({
  fields,
  priorValues,
}: {
  readonly fields: readonly DisclosureField[];
  readonly priorValues: ReadonlyMap<string, PriorValue>;
}) {
  const t = useTranslations(SITE_MESSAGES);
  const tField = useTranslations(FIELD_MESSAGES);
  const format = useFormatter();
  const { change } = useAutosaveActions();
  const last = lastYearOf({ fields, priorOf: (field) => priorValues.get(writeKey(field)) ?? null });
  if (last.kind === LAST_YEAR.NONE) return null;
  if (last.kind === LAST_YEAR.SAME) return <span>{t('sameAsLastYear')}</span>;

  const words = { unnamed: tField('unnamed'), yes: tField('yes'), no: tField('no') };
  const value = last.answers.map(({ field, draft }) => answerWords({ field, draft, words, format })).join(', ');
  return (
    <>
      <span>{tField.rich('prior', { value, strong: (chunks) => <strong>{chunks}</strong> })}</span>
      {last.carry.length === 0 ? null : (
        <Button variant={BUTTON_VARIANT.SUBTLE} onClick={() => last.carry.forEach(change)}>
          <Undo2 aria-hidden="true" />
          {tField('carryForward')}
        </Button>
      )}
    </>
  );
}

'use client';

import { Fieldset } from '@easyesg/ui';
import { FormCheckbox, FormDateField } from '@easyesg/ui/forms';
import { useFormatter, useTranslations } from 'next-intl';
import { useWatch, type Control } from 'react-hook-form';
import { chosenEntities, type NamedEntity } from '../../../tools/advisor-access';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import styles from '../../styles/access.module.css';

/** What the review and the change hold: the entities by id, the last day, and — the review's alone — a decline's reason. */
export interface AdvisorGrantFields {
  chosen: Record<string, boolean>;
  lastDay: string;
  reason: string;
}

/**
 * The grant's two choices (task 119.1, 119.4; FR-195): which entities the firm may open, and its last day.
 *
 * **What the choice opens is said beneath it as it is made**, in the firm's words — *none* said plainly, since a grant
 * of nothing is a real answer (FR-195: the firm sees its client and can open no report until one is added). The review
 * starts with nothing ticked (119.1), which it says as `help`; the change starts from the grant in force, which its own
 * opening sentence says.
 */
export function GrantFields({
  control,
  entities,
  help,
}: {
  readonly control: Control<AdvisorGrantFields>;
  readonly entities: readonly NamedEntity[];
  /** How the choice starts, where the dialogue has not said it already. */
  readonly help?: string;
}) {
  const t = useTranslations(`${ADVISOR_ACCESS_MESSAGES}.grant`);
  const format = useFormatter();
  const chosen = useWatch({ control, name: 'chosen' });
  const opened = chosenEntities({ entities, chosen });

  return (
    <>
      <Fieldset legend={t('legend')}>
        {help === undefined ? null : <p className={`t-body ${styles.lede}`}>{help}</p>}
        {entities.map((entity) => (
          <FormCheckbox key={entity.id} control={control} name={`chosen.${entity.id}`} label={entity.name} />
        ))}
      </Fieldset>
      <p className={`t-body ${styles.lede}`}>
        {opened.length === 0
          ? t('opensNothing')
          : t('opens', {
              names: format.list(
                opened.map((entity) => entity.name),
                'enumeration',
              ),
            })}
      </p>
      <FormDateField control={control} name="lastDay" label={t('lastDay')} help={t('lastDayHelp')} />
    </>
  );
}

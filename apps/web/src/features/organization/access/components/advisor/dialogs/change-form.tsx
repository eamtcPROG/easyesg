'use client';

import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { FormSummary } from '@easyesg/ui/forms';
import type { ClientAccessEntry } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { dateValue } from '@/lib/legal-date';
import { changeAdvisorGrantAction } from '../../../actions/actions';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { NOTICE_REGION } from '../../../tools/access-state';
import { grantRequest, type NamedEntity } from '../../../tools/advisor-access';
import { AccessDialog } from '../../shared/access-dialog';
import { useAccess } from '../../shared/access-context';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import styles from '../../styles/access.module.css';
import { GrantFields, type AdvisorGrantFields } from './grant-fields';
import { useRelationshipAct } from '../../shared/use-relationship-act';

/**
 * A running grant changed (task 119.4; FR-195 behaviour 7, 182/141): **it starts from the grant in force** — its
 * entities ticked, its last day filled — and *Save* replaces both with exactly what is chosen, from the firm's next
 * request. The relationship stays the one the firm was granted, so the history of when it began is kept.
 */
export function ChangeForm({
  entry,
  entities,
}: {
  readonly entry: ClientAccessEntry;
  readonly entities: readonly NamedEntity[];
}) {
  const t = useTranslations(ADVISOR_ACCESS_MESSAGES);
  const tForms = useTranslations('forms');
  const formId = useId();
  const { closePanel } = useAccess();
  const { pending, act } = useRelationshipAct({ head: NOTICE_REGION.ADVISOR, refusedIn: NOTICE_REGION.CHANGE });
  const firm = entry.firmName;

  const { control, handleSubmit } = useForm<AdvisorGrantFields>({
    defaultValues: {
      chosen: Object.fromEntries(entities.map((entity) => [entity.id, entry.entityScope.includes(entity.id)])),
      lastDay: dateValue(entry.expiresOn),
      reason: '',
    },
  });

  const submit = handleSubmit((fields) =>
    act({
      action: () =>
        changeAdvisorGrantAction({
          relationshipId: entry.id,
          grant: grantRequest({ entities, chosen: fields.chosen, lastDay: fields.lastDay }),
        }),
      done: { title: t('done.changed', { firm }), body: t('done.changedBody') },
    }),
  );

  return (
    <AccessDialog
      panel={ACCESS_PANEL.CHANGE}
      title={t('change.heading', { firm })}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={closePanel}>
            {t('change.cancel')}
          </Button>
          <Button type="submit" form={formId} busy={pending}>
            {t('change.submit')}
          </Button>
        </>
      }
    >
      <p className={`t-body ${styles.lede}`}>{t('change.intro')}</p>
      <form id={formId} method="post" onSubmit={(event) => void submit(event)} noValidate className={styles.dialogForm}>
        <FormSummary control={control} title={tForms('summaryTitle')} />
        <GrantFields control={control} entities={entities} />
      </form>
    </AccessDialog>
  );
}

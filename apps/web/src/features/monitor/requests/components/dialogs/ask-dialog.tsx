'use client';

import { BUTTON_VARIANT, Button, Fieldset } from '@easyesg/ui';
import { FormCheckbox, FormSummary } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import type { Notice } from '@/lib/notice';
import { askForReportAction } from '../../actions/actions';
import { NO_SCOPE, REQUEST_PANEL, askRequest, type AskableClient, type RequestFormFields } from '../../tools/report-requests';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';
import styles from '../shared/monitor-requests.module.css';
import { RequestDialogFrame } from './request-dialog-frame';
import { RequestTermsFields } from './request-terms-fields';
import { useRequestAct } from './use-request-act';
import { useRequestPanel } from '../shared/use-request-panel';

/**
 * UC-225 — companies asked for their report (task 247.2; FR-221; `architecture.md` §12.5.6's task-247 row (4)): the
 * clients whose access is granted, ticked, and the year, scope and due date each is asked on. **One request each, all
 * recorded or none** — a company already asked that year refuses the whole ask, said above the form.
 */
export function AskDialog({
  clients,
  onDoneAction,
}: {
  readonly clients: readonly AskableClient[];
  readonly onDoneAction: (notice: Notice) => void;
}) {
  const t = useTranslations(`${MONITOR_REQUESTS_MESSAGES}.askDialog`);
  const tForms = useTranslations('forms');
  const formId = useId();
  const { pending, failure, act } = useRequestAct(onDoneAction);
  const { closePanel } = useRequestPanel();
  const { control, handleSubmit, setError } = useForm<RequestFormFields>({
    defaultValues: {
      fiscalYear: '',
      scope: NO_SCOPE,
      dueDate: '',
      chosen: Object.fromEntries(clients.map((client) => [client.relationshipId, false])),
    },
  });

  const submit = handleSubmit((fields) => {
    const ask = askRequest({ fields, clients, chosen: fields.chosen });
    if (ask === null) {
      // The terms' own rules have passed, so what is missing is a client.
      setError(`chosen.${clients[0]?.relationshipId ?? ''}`, { message: t('clientsRequired') });
      return;
    }
    act({
      action: () => askForReportAction({ ask }),
      done: { title: t('done', { count: ask.relationshipIds.length }), body: t('doneBody') },
    });
  });

  return (
    <RequestDialogFrame
      panel={REQUEST_PANEL.ASK}
      title={t('heading')}
      failure={failure}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={closePanel}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} busy={pending}>
            {t('submit')}
          </Button>
        </>
      }
    >
      <p className={`t-body ${styles.lede}`}>{t('intro')}</p>
      <form id={formId} method="post" onSubmit={(event) => void submit(event)} noValidate className={styles.dialogForm}>
        <FormSummary control={control} title={tForms('summaryTitle')} />
        <Fieldset legend={t('clients')}>
          {clients.map((client) => (
            <FormCheckbox key={client.relationshipId} control={control} name={`chosen.${client.relationshipId}`} label={client.name} />
          ))}
        </Fieldset>
        <RequestTermsFields control={control} />
      </form>
    </RequestDialogFrame>
  );
}

'use client';

import type { ReportRequest } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { FormSummary } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import type { Notice } from '@/lib/notice';
import { changeReportRequestAction } from '../../actions/actions';
import { REQUEST_PANEL, fieldsOf, termsRequest, type RequestFormFields } from '../../tools/report-requests';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';
import styles from '../shared/monitor-requests.module.css';
import { RequestDialogFrame } from './request-dialog-frame';
import { RequestTermsFields } from './request-terms-fields';
import { useRequestAct } from './use-request-act';
import { useRequestPanel } from '../shared/use-request-panel';

/**
 * UC-226 — one request's terms changed (task 247.2; FR-221; `architecture.md` §12.5.6's task-247 row (b)): the year, the
 * scope and the due date, opening as the request stands. **What a change does to the company's answer is said before it
 * is made**: the report it named stays named while it still answers, and is un-named where it no longer does.
 */
export function ChangeDialog({
  request,
  onDoneAction,
}: {
  readonly request: ReportRequest;
  readonly onDoneAction: (notice: Notice) => void;
}) {
  const t = useTranslations(`${MONITOR_REQUESTS_MESSAGES}.change`);
  const tForms = useTranslations('forms');
  const formId = useId();
  const { pending, failure, act } = useRequestAct(onDoneAction);
  const { closePanel } = useRequestPanel();
  const client = request.clientName;
  const { control, handleSubmit } = useForm<RequestFormFields>({
    defaultValues: { ...fieldsOf(request), chosen: {} },
  });

  const submit = handleSubmit((fields) => {
    const terms = termsRequest(fields);
    if (terms === null) return;
    act({
      action: () => changeReportRequestAction({ requestId: request.id, terms }),
      done: { title: t('done', { client }), body: t('doneBody') },
    });
  });

  return (
    <RequestDialogFrame
      panel={REQUEST_PANEL.CHANGE}
      title={t('heading', { client })}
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
      <p className={`t-body ${styles.lede}`}>{t(request.namedAt === null ? 'intro' : 'introNamed', { client })}</p>
      <form id={formId} method="post" onSubmit={(event) => void submit(event)} noValidate className={styles.dialogForm}>
        <FormSummary control={control} title={tForms('summaryTitle')} />
        <RequestTermsFields control={control} />
      </form>
    </RequestDialogFrame>
  );
}

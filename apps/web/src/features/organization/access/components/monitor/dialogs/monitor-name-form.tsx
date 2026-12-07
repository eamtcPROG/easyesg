'use client';

import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { FormSelect, FormSummary } from '@easyesg/ui/forms';
import { useFormatter, useTranslations } from 'next-intl';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { calendarDay } from '@/lib/legal-date';
import { nameReportAction } from '../../../actions/actions';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { NOTICE_REGION } from '../../../tools/access-state';
import type { NamingSubject } from '../../../tools/monitoring-access';
import { AccessDialog } from '../../shared/access-dialog';
import { useAccess } from '../../shared/access-context';
import { useRelationshipAct } from '../../shared/use-relationship-act';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import styles from '../../styles/access.module.css';

interface MonitorNameFields {
  reportId: string;
}

/**
 * UC-227 — the report that answers a monitoring organization's request named (task 247.2; FR-222; `architecture.md`
 * §12.5.6's task-247 row (4)). **What naming means is said before it is done**: the organization may read that report
 * as it is filled in, unfinished answers included, while its access lasts. **The choices are the server's** — the
 * organization's reports of the year asked, at the scope asked or wider — so a report that would not answer is never
 * offered; where none answers yet, the dialogue says how to make one instead of offering an empty choice.
 */
export function MonitorNameForm({ subject }: { readonly subject: NamingSubject }) {
  const t = useTranslations(`${MONITOR_ACCESS_MESSAGES}.nameDialog`);
  const tScope = useTranslations(`${MONITOR_ACCESS_MESSAGES}.requests.scope`);
  const tDone = useTranslations(`${MONITOR_ACCESS_MESSAGES}.done`);
  const tForms = useTranslations('forms');
  const format = useFormatter();
  const formId = useId();
  const { closePanel } = useAccess();
  const { pending, act } = useRelationshipAct({ head: NOTICE_REGION.MONITOR, refusedIn: NOTICE_REGION.MONITOR_NAME });
  const { monitorName: monitor, request } = subject;
  const year = String(request.fiscalYear);

  const { control, handleSubmit } = useForm<MonitorNameFields>({
    defaultValues: { reportId: request.namedReport?.reportId ?? '' },
  });

  const submit = handleSubmit((fields) => {
    act({
      action: () => nameReportAction({ requestId: request.id, reportId: fields.reportId }),
      done: { title: tDone('named', { monitor }), body: tDone('namedBody', { monitor }) },
    });
  });

  const answering = request.answering.length > 0;

  return (
    <AccessDialog
      panel={ACCESS_PANEL.MONITOR_NAME}
      title={t('heading', { monitor })}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={closePanel}>
            {t('cancel')}
          </Button>
          {answering ? (
            <Button type="submit" form={formId} busy={pending}>
              {t('submit')}
            </Button>
          ) : null}
        </>
      }
    >
      <p className={`t-body ${styles.lede}`}>
        {t('intro', {
          monitor,
          year,
          scope: tScope(request.scope),
          date: format.dateTime(calendarDay(request.dueDate), 'calendar'),
        })}
      </p>
      <p className="t-body">{t('visible', { monitor })}</p>
      {answering ? (
        <form id={formId} method="post" onSubmit={(event) => void submit(event)} noValidate className={styles.dialogForm}>
          <FormSummary control={control} title={tForms('summaryTitle')} />
          <FormSelect
            control={control}
            name="reportId"
            label={t('report')}
            help={t('reportHelp', { year })}
            placeholder={t('placeholder')}
            rules={{ required: t('required') }}
            options={request.answering.map((report) => ({
              value: report.reportId,
              label: t('option', {
                entity: report.entityName,
                year: String(report.fiscalYear),
                scope: tScope(report.scope),
              }),
            }))}
          />
        </form>
      ) : (
        <p className="t-body">{t('noneAnswering', { year })}</p>
      )}
    </AccessDialog>
  );
}

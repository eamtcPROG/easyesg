'use client';

import type { MonitoringAccessEntry } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { FormDateField, FormSummary, FormTextArea } from '@easyesg/ui/forms';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { declineMonitoringRequestAction, grantMonitoringAccessAction } from '../../../actions/actions';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { NOTICE_REGION } from '../../../tools/access-state';
import { DECLINE_REASON_MAX_LENGTH } from '../../../tools/advisor-access';
import { monitoringGrantRequest } from '../../../tools/monitoring-access';
import { AccessDialog } from '../../shared/access-dialog';
import { useAccess } from '../../shared/access-context';
import { useRelationshipAct } from '../../shared/use-relationship-act';
import { MONITOR_ACCESS_MESSAGES } from '../shared/monitor-access-messages';
import styles from '../../styles/access.module.css';

/** Which of the review's two answers was pressed — the one whose button shows the wait. */
const REVIEW_ANSWER = { GRANT: 'grant', DECLINE: 'decline' } as const;

type ReviewAnswer = (typeof REVIEW_ANSWER)[keyof typeof REVIEW_ANSWER];

interface MonitorReviewFields {
  lastDay: string;
  reason: string;
}

/**
 * UC-221 and UC-222 — a monitoring organization's waiting request answered (task 246.2; FR-218): granted read-only until
 * a last day or none, or declined with a reason the organization keeps.
 *
 * **What a grant means is said before it is given** (UC-221 step 2): read-only, the report the organization names and
 * no other, unfinished answers included as they are filled in, and revocable at any time. **There is no picker**: a
 * monitor reads no entity set (`architecture.md` §12.5.6's task-246 row (6)), and the report is named later, when the
 * monitor asks for one (task 247).
 */
export function MonitorReviewForm({ entry }: { readonly entry: MonitoringAccessEntry }) {
  const t = useTranslations(MONITOR_ACCESS_MESSAGES);
  const tForms = useTranslations('forms');
  const format = useFormatter();
  const formId = useId();
  const { closePanel } = useAccess();
  const { pending, act } = useRelationshipAct({ head: NOTICE_REGION.MONITOR, refusedIn: NOTICE_REGION.MONITOR_REVIEW });
  const [pressed, setPressed] = useState<ReviewAnswer | null>(null);

  const { control, handleSubmit, getValues, trigger } = useForm<MonitorReviewFields>({
    defaultValues: { lastDay: '', reason: '' },
  });
  const reason = useWatch({ control, name: 'reason' });
  const monitor = entry.monitorName;

  const grant = handleSubmit((fields) => {
    setPressed(REVIEW_ANSWER.GRANT);
    act({
      action: () =>
        grantMonitoringAccessAction({
          relationshipId: entry.id,
          grant: monitoringGrantRequest({ lastDay: fields.lastDay }),
        }),
      done: { title: t('done.granted', { monitor }), body: t('done.grantedBody') },
    });
  });

  const decline = async () => {
    // The reason's own bound, checked alone: a decline sends nothing the grant's field holds.
    if (!(await trigger('reason'))) return;
    const given = getValues('reason').trim();
    setPressed(REVIEW_ANSWER.DECLINE);
    act({
      action: () => declineMonitoringRequestAction({ relationshipId: entry.id, reason: given === '' ? null : given }),
      done: { title: t('done.declined', { monitor }), body: t('done.declinedBody') },
    });
  };

  const asked = format.dateTime(entry.requestedAt, 'long');

  return (
    <AccessDialog
      panel={ACCESS_PANEL.MONITOR_REVIEW}
      title={t('review.heading', { monitor })}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={closePanel}>
            {t('review.cancel')}
          </Button>
          <Button
            type="button"
            variant={BUTTON_VARIANT.SECONDARY}
            busy={pending && pressed === REVIEW_ANSWER.DECLINE}
            onClick={() => void decline()}
          >
            {t('review.decline')}
          </Button>
          <Button type="submit" form={formId} busy={pending && pressed === REVIEW_ANSWER.GRANT}>
            {t('review.submit')}
          </Button>
        </>
      }
    >
      <p className={`t-body ${styles.lede}`}>
        {entry.requester === null
          ? t('review.introUnknown', { monitor, date: asked })
          : t('review.intro', { person: entry.requester.displayName, monitor, date: asked })}
      </p>
      <p className="t-body">{t('review.readOnly')}</p>
      <form id={formId} method="post" onSubmit={(event) => void grant(event)} noValidate className={styles.dialogForm}>
        <FormSummary control={control} title={tForms('summaryTitle')} />
        <FormDateField control={control} name="lastDay" label={t('review.lastDay')} help={t('review.lastDayHelp')} />
        <FormTextArea
          control={control}
          name="reason"
          label={t('review.reason')}
          help={t('review.reasonHelp')}
          count={t('review.reasonCount', { used: reason.length, limit: DECLINE_REASON_MAX_LENGTH })}
          rules={{
            maxLength: {
              value: DECLINE_REASON_MAX_LENGTH,
              message: t('review.reasonTooLong', { limit: DECLINE_REASON_MAX_LENGTH }),
            },
          }}
        />
      </form>
    </AccessDialog>
  );
}

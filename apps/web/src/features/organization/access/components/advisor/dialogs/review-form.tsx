'use client';

import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { FormSummary, FormTextArea } from '@easyesg/ui/forms';
import type { ClientAccessEntry } from '@easyesg/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { declineAdvisorRequestAction, grantAdvisorAccessAction } from '../../../actions/actions';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { NOTICE_REGION } from '../../../tools/access-state';
import { DECLINE_REASON_MAX_LENGTH, grantRequest, type NamedEntity } from '../../../tools/advisor-access';
import { AccessDialog } from '../../shared/access-dialog';
import { useAccess } from '../../shared/access-context';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import styles from '../../styles/access.module.css';
import { GrantFields, type AdvisorGrantFields } from './grant-fields';
import { useRelationshipAct } from '../../shared/use-relationship-act';

/** Which of the review's two answers was pressed — the one whose button shows the wait. */
const REVIEW_ANSWER = { GRANT: 'grant', DECLINE: 'decline' } as const;

type ReviewAnswer = (typeof REVIEW_ANSWER)[keyof typeof REVIEW_ANSWER];

/**
 * UC-201 and UC-202 — a firm's waiting request answered (task 119.1; FR-195, FR-196): granted over the entities chosen
 * until a last day or none, or declined with a reason the organization keeps and the firm is never shown (OQ-26 (4)).
 *
 * **The picker starts empty** (119.1): nothing is opened that the administrator did not tick, and a grant of none is
 * sendable and said as such. **Where the entities could not be read the grant is not offered** — a grant of nothing as
 * the only choice would be a wrong answer dressed as a right one — and the decline still is.
 */
export function ReviewForm({
  entry,
  entities,
}: {
  readonly entry: ClientAccessEntry;
  readonly entities: readonly NamedEntity[] | null;
}) {
  const t = useTranslations(ADVISOR_ACCESS_MESSAGES);
  const tForms = useTranslations('forms');
  const format = useFormatter();
  const formId = useId();
  const { closePanel } = useAccess();
  const { pending, act } = useRelationshipAct({ head: NOTICE_REGION.ADVISOR, refusedIn: NOTICE_REGION.REVIEW });
  const [pressed, setPressed] = useState<ReviewAnswer | null>(null);

  const { control, handleSubmit, getValues, trigger } = useForm<AdvisorGrantFields>({
    defaultValues: {
      chosen: Object.fromEntries((entities ?? []).map((entity) => [entity.id, false])),
      lastDay: '',
      reason: '',
    },
  });
  const reason = useWatch({ control, name: 'reason' });
  const firm = entry.firmName;

  const grant = handleSubmit((fields) => {
    if (entities === null) return;
    setPressed(REVIEW_ANSWER.GRANT);
    act({
      action: () =>
        grantAdvisorAccessAction({
          relationshipId: entry.id,
          grant: grantRequest({ entities, chosen: fields.chosen, lastDay: fields.lastDay }),
        }),
      done: { title: t('done.granted', { firm }), body: t('done.grantedBody') },
    });
  });

  const decline = async () => {
    // The reason's own bound, checked alone: a decline sends nothing the grant's fields hold.
    if (!(await trigger('reason'))) return;
    const given = getValues('reason').trim();
    setPressed(REVIEW_ANSWER.DECLINE);
    act({
      action: () => declineAdvisorRequestAction({ relationshipId: entry.id, reason: given === '' ? null : given }),
      done: { title: t('done.declined', { firm }), body: t('done.declinedBody') },
    });
  };

  const asked = format.dateTime(entry.requestedAt, 'long');

  return (
    <AccessDialog
      panel={ACCESS_PANEL.REVIEW}
      title={t('review.heading', { firm })}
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
          {entities === null ? null : (
            <Button type="submit" form={formId} busy={pending && pressed === REVIEW_ANSWER.GRANT}>
              {t('review.submit')}
            </Button>
          )}
        </>
      }
    >
      <p className={`t-body ${styles.lede}`}>
        {entry.requester === null
          ? t('review.introUnknown', { firm, date: asked })
          : t('review.intro', { person: entry.requester.displayName, firm, date: asked })}
      </p>
      <form id={formId} method="post" onSubmit={(event) => void grant(event)} noValidate className={styles.dialogForm}>
        <FormSummary control={control} title={tForms('summaryTitle')} />
        {entities === null ? (
          <p className="t-body">{t('grant.entitiesUnavailable')}</p>
        ) : (
          <GrantFields control={control} entities={entities} />
        )}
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

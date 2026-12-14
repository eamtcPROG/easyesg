import type { RequesterErasurePreview } from '@easyesg/contracts';
import { CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { FormCheckbox } from '@easyesg/ui/forms';
import type { Control } from 'react-hook-form';
import { useFormatter, useTranslations } from 'use-intl';
import { ERASURE_STANDING, erasureStandingOf } from '../../../tools/requester-erasure-read';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';
import { RequesterErasurePlan } from './requester-erasure-plan';

/** The one thing the operator answers: that the person confirmed a request sent without signing in. */
export interface RequesterErasureFields {
  readonly confirmed: boolean;
}

/**
 * What the operator reads before erasing (task 197): what stands in the way, or the plan and — for a request sent
 * without signing in, where anyone could have typed the address — the confirmation it waits for (FR-207). **The box is
 * the operator's word, not the api's knowledge**: the reply it speaks of is in support's mailbox, which nothing here
 * reads.
 */
export function RequesterErasureReview({
  preview,
  control,
}: {
  readonly preview: RequesterErasurePreview;
  readonly control: Control<RequesterErasureFields>;
}) {
  const t = useTranslations(`${DATA_REQUESTS_MESSAGES}.erasure`);
  const format = useFormatter();

  switch (erasureStandingOf(preview)) {
    case ERASURE_STANDING.RECORDED:
      return (
        <Callout intent={CALLOUT_INTENT.INFO} title={t('recorded.title')} action={null}>
          {t('recorded.body', { reference: preview.reference })}
        </Callout>
      );
    case ERASURE_STANDING.HELD_BACK:
      return (
        <>
          <Callout intent={CALLOUT_INTENT.ATTENTION} title={t('heldBack.title')} action={null}>
            {t('heldBack.body', { organizations: format.list(preview.heldBackBy, 'enumeration') })}
          </Callout>
          <RequesterErasurePlan preview={preview} />
        </>
      );
    case ERASURE_STANDING.READY:
      return (
        <>
          <RequesterErasurePlan preview={preview} />
          {preview.sentSignedIn ? null : (
            <>
              <Callout intent={CALLOUT_INTENT.ATTENTION} title={t('unconfirmed.title')} action={null}>
                {t('unconfirmed.body')}
              </Callout>
              <FormCheckbox
                control={control}
                name="confirmed"
                label={t('unconfirmed.confirm')}
                rules={{ required: t('unconfirmed.missing') }}
              />
            </>
          )}
        </>
      );
  }
}

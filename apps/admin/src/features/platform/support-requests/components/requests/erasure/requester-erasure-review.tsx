import type { RequesterErasurePreview } from '@easyesg/contracts';
import { CALLOUT_INTENT, Callout } from '@easyesg/ui';
import type { Control } from 'react-hook-form';
import { useFormatter, useTranslations } from 'use-intl';
import { ERASURE_STANDING, erasureStandingOf } from '../../../tools/requester-erasure-read';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';
import { UnconfirmedRequest, type RequestConfirmation } from '../shared/unconfirmed-request';
import { RequesterErasurePlan } from './requester-erasure-plan';

/**
 * What the operator reads before erasing (task 197): what stands in the way, or the plan and — for a request sent
 * without signing in — the confirmation it waits for (FR-207).
 */
export function RequesterErasureReview({
  preview,
  control,
}: {
  readonly preview: RequesterErasurePreview;
  readonly control: Control<RequestConfirmation>;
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
            <UnconfirmedRequest control={control} body={t('unconfirmed.body')} missing={t('unconfirmed.missing')} />
          )}
        </>
      );
  }
}

import { CALLOUT_INTENT, Callout } from '@easyesg/ui';
import { FormCheckbox } from '@easyesg/ui/forms';
import type { Control } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { DATA_REQUESTS_MESSAGES } from '../../shared/support-requests-messages';

/** The one thing an operator answers before acting on a request about somebody's data. */
export interface RequestConfirmation {
  readonly confirmed: boolean;
}

/**
 * The confirmation a request sent without signing in waits for (tasks 197, 198; FR-207): anyone could have typed the
 * address, so the person answers from it first. **The box is the operator's word, not the api's knowledge** — the reply
 * it speaks of is in support's mailbox, which nothing here reads. In `components/requests/shared/` because the erasure
 * and the export both wait for it, each saying what waits.
 */
export function UnconfirmedRequest({
  control,
  body,
  missing,
}: {
  readonly control: Control<RequestConfirmation>;
  /** Why to wait, and for what. */
  readonly body: string;
  /** What is said when the box is left unticked. */
  readonly missing: string;
}) {
  const t = useTranslations(`${DATA_REQUESTS_MESSAGES}.unconfirmed`);
  return (
    <>
      <Callout intent={CALLOUT_INTENT.ATTENTION} title={t('title')} action={null}>
        {body}
      </Callout>
      <FormCheckbox control={control} name="confirmed" label={t('confirm')} rules={{ required: missing }} />
    </>
  );
}

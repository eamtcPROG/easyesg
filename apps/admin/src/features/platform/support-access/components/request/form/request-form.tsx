import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  API_OUTCOME,
  type ApiFailure,
  type OrganizationRegisterRow,
  type RaiseSupportAccessRequest,
} from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, useDismissible } from '@easyesg/ui';
import { FormSummary, FormTextArea, FormTextField } from '@easyesg/ui/forms';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { FormActions } from '~/shared/form-actions';
import { FormFields } from '~/shared/form-fields';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { SUPPORT_ACCESS_QUERY_KEY, raiseSupportAccess } from '../../../queries/support-access';
import { isUnknownTicket } from '../../../tools/support-access-request-refusal';

/** The api's cost bounds (`RaiseSupportAccessRequestDto`), restated so a person meets them before submitting. */
const TICKET_MAX = 64;
const REASON_MAX = 500;

type RequestFields = Pick<RaiseSupportAccessRequest, 'ticketReference' | 'reason'>;

/**
 * A-07's request (task 67.9; UC-85) — a ticket reference and a reason, both required (UX-124), against one named
 * organization. **The duration and the mode are shown and not offered**: 60 minutes from the grant and read-only
 * are fixed (project owner, 14 Sep 2026), so a control for either would be a choice that does not exist.
 *
 * **The reason is a multi-line field**: the organization reads it before answering, and it may run to 500 characters.
 * It shipped single-line until `FormTextArea` joined `@easyesg/ui/forms` (14 Sep 2026, UX-89 amended the same day).
 *
 * The refusal is one value with a lifecycle, cleared on the next submission — A-08's invitation form's reading.
 *
 * **A ticket no support request carries is said at its field** (task 77; §12.5.6's task-77 row (9)), not in the
 * callout above the form: the fix is in that field, and the summary links to it.
 */
export function RequestForm({
  organization,
  onSent,
  onCancel,
}: {
  readonly organization: OrganizationRegisterRow;
  readonly onSent: (organizationName: string) => void;
  readonly onCancel: () => void;
}) {
  const t = useTranslations('platform.supportAccess.request');
  const queryClient = useQueryClient();
  const { control, handleSubmit, setError } = useForm<RequestFields>({ mode: 'onTouched' });
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  // A refusal leaves after a while, or when closed (design_spec.md §8.1, 28 Sep 2026); the next attempt's is a new
  // object and shows again.
  const [shownFailure, dismissFailure] = useDismissible(failure);

  const { mutate: raise, isPending } = useMutation({
    mutationFn: raiseSupportAccess,
    onSuccess: (outcome) => {
      if (isUnknownTicket(outcome)) {
        setError('ticketReference', { message: t('ticketUnknown') }, { shouldFocus: true });
        return;
      }
      if (outcome.status !== API_OUTCOME.Ok) {
        setFailure(outcome);
        return;
      }
      void queryClient.invalidateQueries({ queryKey: SUPPORT_ACCESS_QUERY_KEY });
      onSent(organization.name);
    },
  });

  const submit = handleSubmit((fields) => {
    setFailure(null);
    raise({ organizationId: organization.id, ...fields });
  });

  return (
    <ScreenCard id="support-access-request" title={t('title')} description={t('lede')}>
      <ScreenCardBody>
        {shownFailure === null ? null : (
          <ExpiringRefusal
            failure={shownFailure}
            title={t('problemTitle')}
            fallback={t('problemTitle')}
            onDismiss={dismissFailure}
          />
        )}

        <dl className="t-body grid grid-cols-1 gap-x-[var(--space-4)] gap-y-[var(--space-2)] sm:grid-cols-[auto_1fr]">
          <dt className="text-[var(--text-muted)]">{t('organization')}</dt>
          <dd>{organization.name}</dd>
          <dt className="text-[var(--text-muted)]">{t('duration')}</dt>
          <dd>{t('durationValue')}</dd>
          <dt className="text-[var(--text-muted)]">{t('mode')}</dt>
          <dd>{t('modeValue')}</dd>
        </dl>

        <form
          method="post"
          onSubmit={(event) => void submit(event)}
          noValidate
          className="flex flex-col gap-[var(--space-6)]"
        >
          <FormSummary control={control} title={t('summaryTitle')} />

          <FormFields>
            <FormTextField
              control={control}
              name="ticketReference"
              label={t('ticketLabel')}
              help={t('ticketHelp')}
              autoComplete="off"
              rules={{
                required: t('ticketMissing'),
                validate: (value) => value.trim() !== '' || t('ticketMissing'),
                maxLength: { value: TICKET_MAX, message: t('ticketTooLong') },
              }}
            />

            <FormTextArea
              control={control}
              name="reason"
              label={t('reasonLabel')}
              help={t('reasonHelp')}
              autoComplete="off"
              rules={{
                required: t('reasonMissing'),
                validate: (value) => value.trim() !== '' || t('reasonMissing'),
                maxLength: { value: REASON_MAX, message: t('reasonTooLong') },
              }}
            />
          </FormFields>

          <FormActions>
            <Button type="submit" busy={isPending}>
              {t('submit')}
            </Button>
            <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onCancel}>
              {t('cancel')}
            </Button>
          </FormActions>
        </form>
      </ScreenCardBody>
    </ScreenCard>
  );
}

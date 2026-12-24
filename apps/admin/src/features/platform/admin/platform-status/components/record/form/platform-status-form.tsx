import type { PlatformStatusRecord, PublishPlatformStatusRequest } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { FormSummary } from '@easyesg/ui/forms';
import { useId } from 'react';
import { useFormState, type UseFormReturn } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { FormActions } from '~/shared/form-actions';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import {
  platformStatusFieldsOf,
  publicationRequestOf,
  type PlatformStatusFields,
} from '../../../tools/platform-status-fields';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';
import { PlatformStatusMaintenance } from './platform-status-maintenance';
import { PlatformStatusMessage } from './platform-status-message';
import { PlatformStatusStateChoice } from './platform-status-state-choice';

/**
 * A-24's one card of fields (task 233; `architecture.md` §12.5.6's task-233 row) — the state, the message in each
 * language and planned maintenance, with an explicit publication (§4.6's Record).
 *
 * **The field-level checks live with the fields** — a state chosen, a message's length, the Romanian a translation needs
 * (row (3)), a window's four parts present and its times 24-hour — and what the status may say beyond them is the api's:
 * a window ending before it starts or already over is refused there and worded in the notice. Publish is offered once
 * something changed, since the api refuses a publication identical to what is in force.
 */
export function PlatformStatusForm({
  form,
  record,
  pending,
  effectId,
  onSave,
}: {
  readonly form: UseFormReturn<PlatformStatusFields>;
  readonly record: PlatformStatusRecord;
  readonly pending: boolean;
  /** The sentence beside the form that says what a publication does. */
  readonly effectId: string;
  readonly onSave: (request: PublishPlatformStatusRequest) => void;
}) {
  const t = useTranslations(`${PLATFORM_STATUS_MESSAGES}.form`);
  const titleId = useId();
  const { control, handleSubmit, reset } = form;
  const { isDirty } = useFormState({ control });

  const submit = handleSubmit((fields) => {
    // `PlatformStatusStateChoice`'s rule has refused anything else before this runs.
    if (fields.state === null) return;
    onSave(publicationRequestOf({ fields: { ...fields, state: fields.state }, revision: record.revision }));
  });

  return (
    <ScreenCard id={titleId} title={t('title')}>
      <ScreenCardBody>
        <form
          method="post"
          onSubmit={(event) => void submit(event)}
          noValidate
          className="flex flex-col gap-[var(--space-7)]"
        >
          <FormSummary control={control} title={t('summaryTitle')} />

          <PlatformStatusStateChoice control={control} />
          <PlatformStatusMessage control={control} />
          <PlatformStatusMaintenance control={control} />

          <FormActions>
            <Button type="submit" busy={pending} disabled={pending || !isDirty} aria-describedby={effectId}>
              {t('save')}
            </Button>
            <Button
              type="button"
              variant={BUTTON_VARIANT.SECONDARY}
              disabled={!isDirty}
              onClick={() => reset(platformStatusFieldsOf(record))}
            >
              {t('reset')}
            </Button>
          </FormActions>
        </form>
      </ScreenCardBody>
    </ScreenCard>
  );
}

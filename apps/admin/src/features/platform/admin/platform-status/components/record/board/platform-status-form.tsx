import { type PlatformStatusRecord, type PublishPlatformStatusRequest } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { FormCheckbox, FormDateField, FormSummary, FormTextArea, FormTextField } from '@easyesg/ui/forms';
import { LOCALES, SOURCE_LOCALE } from '@easyesg/i18n';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import {
  characterCount,
  minutesOf,
  platformStatusFieldsOf,
  publicationRequestOf,
  type PlatformStatusFields,
} from '../../../tools/platform-status-fields';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';
import { PlatformStatusStateChoice } from './platform-status-state-choice';

/** The api's bound on one language's message, in characters (`architecture.md` §12.5.6's task-233 row (3)). */
const MESSAGE_MAX = 500;

/**
 * A-24's one group of fields (task 233; `architecture.md` §12.5.6's task-233 row) — the state, the message in each
 * language and planned maintenance, with an explicit publication (§4.6's Record). **In `board/`**, because the board is
 * its one reader (`shared-how-many-siblings`).
 *
 * **The field-level checks live here** — a state chosen, a message's length, the Romanian a translation needs (row (3)),
 * a window's four parts present and its times 24-hour — and what the status may say beyond them is the api's: a window
 * ending before it starts or already over is refused there and worded in the notice. **The window is typed in
 * Chișinău time** (row (4)), which the field help says. Publish is offered once something changed, since the api
 * refuses a publication identical to what is in force.
 */
export function PlatformStatusForm({
  record,
  pending,
  onSave,
}: {
  readonly record: PlatformStatusRecord;
  readonly pending: boolean;
  readonly onSave: (request: PublishPlatformStatusRequest) => void;
}) {
  const t = useTranslations(`${PLATFORM_STATUS_MESSAGES}.form`);
  const titleId = useId();
  const effectId = useId();
  const { control, handleSubmit, reset, formState } = useForm<PlatformStatusFields>({
    mode: 'onTouched',
    defaultValues: platformStatusFieldsOf(record),
  });
  const announce = useWatch({ control, name: 'announce' });

  const submit = handleSubmit((fields) => {
    // `PlatformStatusStateChoice`'s rule has refused anything else before this runs.
    if (fields.state === null) return;
    onSave(publicationRequestOf({ fields: { ...fields, state: fields.state }, revision: record.revision }));
  });

  const required = (message: string) => ({ required: message, validate: (value: string) => value.trim() !== '' || message });
  const time = (message: string) => ({
    required: message,
    validate: (value: string) => minutesOf(value.trim()) !== null || t('timeMalformed'),
  });

  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-[var(--space-3)]">
      <h2 id={titleId} className="t-heading-3">
        {t('title')}
      </h2>

      <form method="post" onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-[var(--space-4)]">
        <FormSummary control={control} title={t('summaryTitle')} />

        <PlatformStatusStateChoice control={control} />

        {LOCALES.map((locale) => (
          <FormTextArea
            key={locale}
            control={control}
            name={locale}
            label={t('messageLabel', { locale })}
            help={t('messageHelp', { locale })}
            rows={3}
            rules={{
              validate: (value, fields) => {
                if (characterCount(value) > MESSAGE_MAX) return t('messageTooLong');
                const translated = LOCALES.some((other) => other !== SOURCE_LOCALE && fields[other].trim() !== '');
                if (locale === SOURCE_LOCALE && value.trim() === '' && translated) return t('messageRomanianMissing');
                return true;
              },
            }}
          />
        ))}

        <FormCheckbox control={control} name="announce" label={t('announceLabel')} help={t('announceHelp')} />

        {announce ? (
          <div className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2">
            <FormDateField control={control} name="startDay" label={t('startDayLabel')} rules={required(t('startDayMissing'))} />
            <FormTextField
              control={control}
              name="startTime"
              type="time"
              label={t('startTimeLabel')}
              help={t('timeHelp')}
              rules={time(t('startTimeMissing'))}
            />
            <FormDateField control={control} name="endDay" label={t('endDayLabel')} rules={required(t('endDayMissing'))} />
            <FormTextField
              control={control}
              name="endTime"
              type="time"
              label={t('endTimeLabel')}
              help={t('timeHelp')}
              rules={time(t('endTimeMissing'))}
            />
          </div>
        ) : null}

        <p id={effectId} className="t-caption text-[var(--text-muted)]">
          {t('effect')}
        </p>

        <div className="flex flex-wrap gap-[var(--space-3)]">
          <Button type="submit" busy={pending} disabled={pending || !formState.isDirty} aria-describedby={effectId}>
            {t('save')}
          </Button>
          <Button
            type="button"
            variant={BUTTON_VARIANT.SECONDARY}
            disabled={!formState.isDirty}
            onClick={() => reset(platformStatusFieldsOf(record))}
          >
            {t('reset')}
          </Button>
        </div>
      </form>
    </section>
  );
}

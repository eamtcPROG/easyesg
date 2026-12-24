import { FormCheckbox, FormDateField, FormTextField } from '@easyesg/ui/forms';
import { useWatch, type Control } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { minutesOf, type PlatformStatusFields } from '../../../tools/platform-status-fields';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';

/**
 * A-24's planned maintenance (tasks 233, 294): a checkbox that says what announcing does, and the window's four parts once
 * it is ticked. **The window is typed in Chișinău time** (`architecture.md` §12.5.6's task-233 row (4)), which each time's
 * help says.
 */
export function PlatformStatusMaintenance({ control }: { readonly control: Control<PlatformStatusFields> }) {
  const t = useTranslations(`${PLATFORM_STATUS_MESSAGES}.form`);
  const announce = useWatch({ control, name: 'announce' });

  const required = (message: string) => ({
    required: message,
    validate: (value: string) => value.trim() !== '' || message,
  });
  const time = (message: string) => ({
    required: message,
    validate: (value: string) => minutesOf(value.trim()) !== null || t('timeMalformed'),
  });

  return (
    <div className="flex flex-col gap-[var(--space-5)]">
      <FormCheckbox control={control} name="announce" label={t('announceLabel')} help={t('announceHelp')} />

      {announce ? (
        <div className="grid max-w-[560px] grid-cols-1 gap-[var(--space-5)] sm:grid-cols-2">
          <FormDateField
            control={control}
            name="startDay"
            label={t('startDayLabel')}
            rules={required(t('startDayMissing'))}
          />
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
    </div>
  );
}

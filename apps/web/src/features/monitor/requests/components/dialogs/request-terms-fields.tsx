'use client';

import { REPORT_SCOPE } from '@easyesg/contracts';
import { FormDateField, FormSelect, FormTextField } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';
import { typedYear, type RequestFormFields } from '../../tools/report-requests';
import { MONITOR_REQUESTS_MESSAGES } from '../shared/monitor-requests-messages';

/**
 * What a request asks — the year, the scope and the due date — the fields the ask and the change share (task 247.2;
 * FR-221 behaviour 1, 4). **The due date is a day in Chișinău** (§12.5.6's task-247 row (3)), said beside it; whether it
 * is before today there is the api's to judge, and its refusal is said above the form.
 */
export function RequestTermsFields({ control }: { readonly control: Control<RequestFormFields> }) {
  const t = useTranslations(`${MONITOR_REQUESTS_MESSAGES}.terms`);
  const tScope = useTranslations(`${MONITOR_REQUESTS_MESSAGES}.scope`);

  return (
    <>
      <FormTextField
        control={control}
        name="fiscalYear"
        label={t('year')}
        help={t('yearHelp')}
        inputMode="numeric"
        autoComplete="off"
        rules={{
          required: t('yearRequired'),
          validate: (value) => typedYear(value) !== null || t('yearInvalid'),
        }}
      />
      <FormSelect
        control={control}
        name="scope"
        label={t('scope')}
        help={t('scopeHelp')}
        placeholder={t('scopePlaceholder')}
        rules={{ required: t('scopeRequired') }}
        options={Object.values(REPORT_SCOPE).map((scope) => ({ value: scope, label: tScope(scope) }))}
      />
      <FormDateField
        control={control}
        name="dueDate"
        label={t('due')}
        help={t('dueHelp')}
        rules={{ required: t('dueRequired') }}
      />
    </>
  );
}

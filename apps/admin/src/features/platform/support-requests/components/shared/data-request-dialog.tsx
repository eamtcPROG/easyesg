import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_OUTCOME, DATA_SUBJECT_REQUEST_KIND, type ApiFailure } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, Dialog, MAIN_CONTENT_ID, useDismissible } from '@easyesg/ui';
import { FormDateField, FormSelect, FormSummary, FormTextField, fieldElementId, useFieldScope } from '@easyesg/ui/forms';
import { useId, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useFormatter, useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { DATA_SUBJECT_REQUESTS_QUERY_KEY, recordDataSubjectRequest } from '../../queries/data-subject-requests';
import {
  DATA_REQUEST_SUBJECT,
  NO_KIND,
  TICKET_REFERENCE_SHAPE,
  categoriesBeside,
  dataRequestBodyOf,
  dataRequestFieldsOf,
  keepsData,
  type DataRequestFields,
  type DataRequestSubject,
} from '../../tools/data-request-fields';
import { instantOfLegalDay, legalToday } from '../../tools/legal-day';
import { PersonalDataChoice } from './personal-data-choice';
import { DATA_REQUESTS_MESSAGES } from './support-requests-messages';

const KINDS = Object.values(DATA_SUBJECT_REQUEST_KIND);

/**
 * The form that records a data-subject request once carried out, or corrects a record (task 196; FR-207, UC-182;
 * `architecture.md` §12.5.6's task-196 row). **In `components/shared/`** because both lists open it: a request's row with
 * its reference, which is then a fact rather than a field, and a standing record with what it says, its reference
 * editable since the wrong request is one of the mistakes a correction mends.
 *
 * **The day the request arrived is never asked** — the server copies it from the request — and a correction shows it.
 * The categories are asked once the kind is chosen, under that kind's words; an erasure asks twice, what was erased and
 * what was kept, and a category ticked in one set leaves the other. What was wrong with the sets is cleared by another
 * kind, which asks them anew.
 *
 * **A record written takes focus to the page's content** rather than to the control that opened the form: that control
 * is gone, its list left behind or its row replaced (UX-113). The refusal is one value with a lifecycle — a `useState`.
 */
export function DataRequestDialog({
  subject,
  onClose,
  onRecorded,
}: {
  readonly subject: DataRequestSubject;
  readonly onClose: () => void;
  /** The record is written: the caller closes the form on the list that now holds it. */
  readonly onRecorded: () => void;
}) {
  const t = useTranslations(`${DATA_REQUESTS_MESSAGES}.form`);
  const tRecords = useTranslations(DATA_REQUESTS_MESSAGES);
  const tChrome = useTranslations('chrome.dialog');
  const format = useFormatter();
  const queryClient = useQueryClient();
  const formId = useId();
  const recorded = useRef(false);
  const { clearErrors, control, getValues, handleSubmit, setValue } = useForm<DataRequestFields>({
    mode: 'onTouched',
    defaultValues: dataRequestFieldsOf(subject),
  });
  const scope = useFieldScope(control);
  const kind = useWatch({ control, name: 'kind' });
  const categories = useWatch({ control, name: 'categories' });
  const retained = useWatch({ control, name: 'retained' });
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [shownFailure, dismissFailure] = useDismissible(failure);
  const [today] = useState(() => legalToday(new Date()));

  const { mutate: record, isPending } = useMutation({
    mutationFn: recordDataSubjectRequest,
    onSuccess: async (outcome) => {
      if (outcome.status !== API_OUTCOME.Ok) {
        setFailure(outcome);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: DATA_SUBJECT_REQUESTS_QUERY_KEY });
      recorded.current = true;
      onRecorded();
    },
  });

  const submit = handleSubmit((fields) => {
    const body = dataRequestBodyOf({ fields, subject });
    if (body === null) return;
    setFailure(null);
    record(body);
  });

  const erasure = keepsData(kind);
  const correction = subject.kind === DATA_REQUEST_SUBJECT.RECORD ? subject.record : null;

  return (
    <Dialog
      open
      onClose={onClose}
      closeLabel={tChrome('close')}
      title={correction === null ? t('record.title') : t('correct.title', { reference: correction.reference })}
      description={correction === null ? t('record.lede') : t('correct.lede')}
      onCloseAutoFocus={(event) => {
        if (!recorded.current) return;
        event.preventDefault();
        document.getElementById(MAIN_CONTENT_ID)?.focus({ preventScroll: true });
      }}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} busy={isPending}>
            {correction === null ? t('record.submit') : t('correct.submit')}
          </Button>
        </>
      }
    >
      {shownFailure === null ? null : (
        <ExpiringRefusal
          failure={shownFailure}
          title={t('problemTitle')}
          fallback={t('problemBody')}
          onDismiss={dismissFailure}
        />
      )}

      <form
        id={formId}
        method="post"
        noValidate
        className="flex flex-col gap-[var(--space-4)]"
        onSubmit={(event) => void submit(event)}
      >
        <FormSummary control={control} title={t('summaryTitle')} />

        {correction === null ? (
          <dl>
            <dt className="t-label">{t('reference')}</dt>
            <dd className="t-body" translate="no">
              {getValues('reference')}
            </dd>
          </dl>
        ) : (
          <FormTextField
            control={control}
            name="reference"
            label={t('reference')}
            help={t('referenceHelp', { day: format.dateTime(instantOfLegalDay(correction.receivedOn), 'long') })}
            autoComplete="off"
            rules={{
              required: t('referenceMissing'),
              pattern: { value: TICKET_REFERENCE_SHAPE, message: t('referenceInvalid') },
            }}
          />
        )}

        <FormSelect
          control={control}
          name="kind"
          label={t('kind')}
          placeholder={t('kindPlaceholder')}
          options={KINDS.map((candidate) => ({ value: candidate, label: tRecords(`kinds.${candidate}`) }))}
          rules={{ required: t('kindMissing'), onChange: () => clearErrors(['categories', 'retained']) }}
        />

        <FormDateField
          control={control}
          name="fulfilledOn"
          label={t('fulfilledOn')}
          max={today}
          rules={{
            required: t('fulfilledOnMissing'),
            validate: (day) => day <= legalToday(new Date()) || t('fulfilledOnFuture'),
          }}
        />

        {kind === NO_KIND ? null : (
          <Controller
            control={control}
            name="categories"
            rules={{ validate: (chosen, fields) => keepsData(fields.kind) || chosen.length > 0 || t('actedMissing') }}
            render={({ field, fieldState }) => (
              <PersonalDataChoice
                id={fieldElementId({ scope, name: field.name })}
                legend={tRecords(`acted.${kind}`)}
                offered={erasure ? categoriesBeside(retained) : categoriesBeside([])}
                value={field.value}
                onChange={(next) => {
                  field.onChange(next);
                  // One ticked as kept before another kind was chosen is out of sight there, so ticking it here takes it.
                  setValue('retained', retained.filter((category) => !next.includes(category)));
                }}
                error={fieldState.error?.message}
              />
            )}
          />
        )}

        {erasure ? (
          <Controller
            control={control}
            name="retained"
            rules={{ validate: (chosen, fields) => !keepsData(fields.kind) || chosen.length > 0 || t('keptMissing') }}
            render={({ field, fieldState }) => (
              <PersonalDataChoice
                id={fieldElementId({ scope, name: field.name })}
                legend={tRecords('kept')}
                help={t('keptHelp')}
                offered={categoriesBeside(categories)}
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
        ) : null}
      </form>
    </Dialog>
  );
}

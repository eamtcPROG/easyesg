import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_OUTCOME, type AdoptTaxonomyVersionRequest, type ApiFailure, type TaxonomyConsole } from '@easyesg/contracts';
import { Button, useDismissible } from '@easyesg/ui';
import { FormDateField, FormSelect, FormSummary } from '@easyesg/ui/forms';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { FormActions } from '~/shared/form-actions';
import { FormFields } from '~/shared/form-fields';
import { adoptTaxonomyVersion, taxonomyConsoleQuery } from '../../../queries/taxonomy-console';
import { ADOPTION_MESSAGES } from '../shared/adoption-messages';

type AdoptionChoice = Pick<AdoptTaxonomyVersionRequest, 'version' | 'templateVersion' | 'from'>;

/**
 * A new adoption window (task 67.6; FR-66; 182/52): the version, the template release it is exported into, and the day
 * from which a period starting then pins them. Saved against the open window's revision, so a colleague's adoption is
 * refused rather than overwritten.
 *
 * **Three bound fields** (`@easyesg/ui/forms`), so each one's id, error and summary entry come from one `control`.
 * **The version and its template are one choice**: the templates offered are the chosen version's, and a template the
 * version no longer offers is refused at the field rather than sent — which is why choosing the version re-judges the
 * template, **once the template holds a value** (10 Dec 2026). `deps` judged it whatever it held, so choosing the first
 * field told the operator to choose the second before they had reached it; a template not yet chosen is the summary's
 * at submission, like any other field left empty. The refusal is one value with a lifecycle, cleared on the next
 * submission — a `useState`. **Busy until the schedule is read again** (task 278.2): it holds the revision the next
 * adoption is made against, and nothing else on the screen changes with it.
 */
export function AdoptionForm({ console }: { readonly console: TaxonomyConsole }) {
  const t = useTranslations(ADOPTION_MESSAGES);
  const queryClient = useQueryClient();
  const open = console.adoption.find((window) => window.validTo === null);
  const { control, getValues, handleSubmit, trigger } = useForm<AdoptionChoice>({
    mode: 'onTouched',
    defaultValues: { version: '', templateVersion: '', from: '' },
  });
  const version = useWatch({ control, name: 'version' });
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [shownFailure, dismissFailure] = useDismissible(failure);

  const templatesOf = (chosen: string): readonly string[] =>
    console.versions.find((candidate) => candidate.version === chosen)?.templateVersions ?? [];

  const { mutate: adopt, isPending } = useMutation({
    mutationFn: adoptTaxonomyVersion,
    onSuccess: async (outcome) => {
      if (outcome.status !== API_OUTCOME.Ok) {
        setFailure(outcome);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: taxonomyConsoleQuery().queryKey });
    },
  });

  const submit = handleSubmit((choice) => {
    setFailure(null);
    adopt({ ...choice, expectedRevision: open?.revision ?? 0 });
  });

  return (
    <>
      <form method="post" noValidate className="flex flex-col gap-[var(--space-6)]" onSubmit={(event) => void submit(event)}>
        <FormSummary control={control} title={t('summaryTitle')} />
        <FormFields>
          <FormSelect
            control={control}
            name="version"
            label={t('version')}
            options={console.versions.map((candidate) => ({ value: candidate.version, label: candidate.version }))}
            rules={{
              required: t('versionMissing'),
              onChange: () => {
                if (getValues('templateVersion') !== '') void trigger('templateVersion');
              },
            }}
          />
          <FormSelect
            control={control}
            name="templateVersion"
            label={t('template')}
            options={templatesOf(version).map((template) => ({ value: template, label: template }))}
            rules={{
              required: t('templateMissing'),
              validate: (template, values) => templatesOf(values.version).includes(template) || t('templateMissing'),
            }}
          />
          <FormDateField control={control} name="from" label={t('day')} help={t('dayHelp')} rules={{ required: t('dayMissing') }} />
        </FormFields>
        <FormActions>
          <Button type="submit" busy={isPending}>
            {t('adopt')}
          </Button>
        </FormActions>
      </form>
      {shownFailure === null ? null : (
        <ExpiringRefusal failure={shownFailure} title={t('problemTitle')} fallback={t('problemBody')} onDismiss={dismissFailure} />
      )}
    </>
  );
}

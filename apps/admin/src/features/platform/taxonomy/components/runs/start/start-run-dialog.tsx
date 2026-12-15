import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { API_OUTCOME, type ApiFailure, type MigrationRunRequest } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, Dialog, useDismissible } from '@easyesg/ui';
import { FormSelect, FormSummary } from '@easyesg/ui/forms';
import { useNavigate } from '@tanstack/react-router';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslations } from 'use-intl';
import { ExpiringRefusal } from '~/realm/components/shared/expiring-refusal';
import { RefusalCallout } from '~/realm/components/shared/refusal-callout';
import { RUN_PREVIEW_SCOPE, migrationRunPreviewQuery, startMigrationRun } from '../../../queries/migration-runs';

/**
 * UX-123 before a run starts (task 67.7; UC-78; 182/42, 182/43): the blast radius — how the pair's determination lands
 * each report, how many reports across how many organizations, and how many on the version a run leaves out as
 * read-only — stated before the confirmation, and the run started on it. **The request returns at once** and the
 * console goes to the run's page, where the worker's progress is read. **It goes as soon as the start is answered** (task
 * 278.2): nothing of this screen is read again on the way out, since the next opening of it reads everything — only the
 * blast radius is kept between openings, so only that is marked untrue. The button stays busy until the page is up, so a
 * second press cannot start a second run.
 *
 * **The template is a bound field** (`@easyesg/ui/forms`), opening on the newer version's latest, so its id, its error
 * and its summary entry come from one `control`; the blast radius is read for whichever template it holds. The start is
 * the form's submit, standing in the dialogue's closing row and joined to the form by its `form` attribute, as A-08's
 * invitation does. It waits for the blast radius once a template is chosen — the confirmation states it — and with none
 * chosen it submits, so the field says what is missing. The refusal is one value with a lifecycle — a `useState`.
 */
export function StartRunDialog({
  pair,
  templates,
  onClose,
}: {
  readonly pair: { readonly from: string; readonly to: string };
  readonly templates: readonly string[];
  readonly onClose: () => void;
}) {
  const t = useTranslations('platform.taxonomy.start');
  const tChrome = useTranslations('chrome.dialog');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const formId = useId();
  const { control, handleSubmit } = useForm<Pick<MigrationRunRequest, 'toTemplateVersion'>>({
    mode: 'onTouched',
    defaultValues: { toTemplateVersion: templates.at(-1) ?? '' },
  });
  const template = useWatch({ control, name: 'toTemplateVersion' });
  const [failure, setFailure] = useState<ApiFailure | null>(null);
  const [shownFailure, dismissFailure] = useDismissible(failure);
  const preview = useQuery({
    ...migrationRunPreviewQuery({ ...pair, toTemplateVersion: template }),
    enabled: template !== '',
  });

  const { mutate: start, isPending } = useMutation({
    mutationFn: startMigrationRun,
    onSuccess: async (outcome) => {
      if (outcome.status !== API_OUTCOME.Ok) {
        setFailure(outcome);
        return;
      }
      void queryClient.invalidateQueries({ queryKey: RUN_PREVIEW_SCOPE, refetchType: 'none' });
      await navigate({ to: '/taxonomy/runs/$runId', params: { runId: outcome.value.id } });
    },
  });

  const radius = preview.data?.status === API_OUTCOME.Ok ? preview.data.value : null;
  const submit = handleSubmit(({ toTemplateVersion }) => {
    setFailure(null);
    start({ ...pair, toTemplateVersion });
  });
  return (
    <Dialog
      open
      onClose={onClose}
      closeLabel={tChrome('close')}
      title={t('title', pair)}
      description={t('lede')}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button
            type="submit"
            form={formId}
            busy={isPending}
            disabled={template !== '' && (radius === null || radius.reports === 0)}
          >
            {radius === null ? t('confirmPending') : t('confirm', { reports: radius.reports })}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-[var(--space-4)]">
        <form id={formId} method="post" noValidate className="flex flex-col gap-[var(--space-3)]" onSubmit={(event) => void submit(event)}>
          <FormSummary control={control} title={t('summaryTitle')} />
          <FormSelect
            control={control}
            name="toTemplateVersion"
            label={t('template')}
            options={templates.map((candidate) => ({ value: candidate, label: candidate }))}
            rules={{ required: t('templateMissing') }}
          />
        </form>
        {preview.data !== undefined && preview.data.status !== API_OUTCOME.Ok ? (
          <RefusalCallout failure={preview.data} title={t('previewProblemTitle')} fallback={t('previewProblemBody')} />
        ) : radius === null ? (
          <p className="t-body text-[var(--text-muted)]">{t('reading')}</p>
        ) : (
          <dl className="flex flex-col gap-[var(--space-2)]">
            <div>
              <dt className="t-label">{t('determination')}</dt>
              <dd className="t-body">{t(`lands.${radius.determination}`)}</dd>
            </div>
            <div>
              <dt className="t-label">{t('reach')}</dt>
              <dd className="t-body">{t('reachValue', { reports: radius.reports, organizations: radius.organizations })}</dd>
            </div>
            <div>
              <dt className="t-label">{t('leftOut')}</dt>
              <dd className="t-body">{t('leftOutValue', { reports: radius.leftOut })}</dd>
            </div>
          </dl>
        )}
        <p className="t-body">{t('kept')}</p>
        {shownFailure === null ? null : (
          <ExpiringRefusal failure={shownFailure} title={t('problemTitle')} fallback={t('problemBody')} onDismiss={dismissFailure} />
        )}
      </div>
    </Dialog>
  );
}

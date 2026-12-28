'use client';

import type { ProgressEntry } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, Callout, Dialog, Fieldset } from '@easyesg/ui';
import { FormCheckbox, FormSummary, FormTextArea } from '@easyesg/ui/forms';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { calendarDay } from '@/lib/legal-date';
import { failureNotice, successNotice, type Notice } from '@/lib/notice';
import { remindLateClientsAction } from '../../actions/actions';
import { PROGRESS_PANEL, REMINDER_NOTE_MAX_LENGTH, reminderRequest, type ReminderFields } from '../../tools/reminder';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';
import styles from '../shared/monitor-progress.module.css';
import { useProgressPanel } from '../shared/use-progress-panel';

/**
 * UC-233 — late companies reminded (task 251.2; FR-228; `design_spec.md` S-47; `architecture.md` §12.5.6's task-251 row
 * (4)): each overdue request not reminded in the last 24 hours, ticked, and an optional note every company reads with it.
 * **All reminded or none** — the api refuses the whole selection where one cannot be, said above the form. Composed from
 * S-46's ask: §11.5's `Dialog`, the address naming it (`?panel=remind`), a done act closing it and reported above the list.
 */
export function MonitorProgressRemind({
  entries,
  onDoneAction,
}: {
  readonly entries: readonly ProgressEntry[];
  readonly onDoneAction: (notice: Notice) => void;
}) {
  const t = useTranslations(`${MONITOR_PROGRESS_MESSAGES}.remindDialog`);
  const tForms = useTranslations('forms');
  const tCommon = useTranslations('identity');
  const tDialog = useTranslations('chrome.dialog');
  const format = useFormatter();
  const formId = useId();
  const { panel, closePanel } = useProgressPanel();
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<Notice | null>(null);
  const { control, handleSubmit, setError } = useForm<ReminderFields>({
    defaultValues: { note: '', chosen: Object.fromEntries(entries.map((entry) => [entry.request.id, false])) },
  });
  const note = useWatch({ control, name: 'note' });

  const submit = handleSubmit((fields) => {
    const reminder = reminderRequest({ fields, entries });
    if (reminder === null) {
      setError(`chosen.${entries[0]?.request.id ?? ''}`, { message: t('clientsRequired') });
      return;
    }
    setFailure(null);
    startTransition(async () => {
      const outcome = await answerOrUnreachable(remindLateClientsAction({ reminder }));
      if (outcome.status === API_OUTCOME.Ok) {
        onDoneAction(
          successNotice({ copy: { title: t('done', { count: reminder.requestIds.length }), body: t('doneBody') } }),
        );
        closePanel();
        return;
      }
      setFailure(
        failureNotice({ outcome, unreachable: { title: tCommon('unreachable.title'), body: tCommon('unreachable.body') } }),
      );
    });
  });

  return (
    <Dialog
      open={panel === PROGRESS_PANEL.REMIND}
      onClose={closePanel}
      title={t('heading')}
      closeLabel={tDialog('close')}
      footer={
        <>
          <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={closePanel}>
            {t('cancel')}
          </Button>
          <Button type="submit" form={formId} busy={pending}>
            {t('submit')}
          </Button>
        </>
      }
    >
      {failure === null ? null : (
        <Callout intent={failure.intent} title={failure.title} action={failure.action}>
          {failure.body}
        </Callout>
      )}
      <p className={`t-body ${styles.lede}`}>{t('intro')}</p>
      <form id={formId} method="post" onSubmit={(event) => void submit(event)} noValidate className={styles.dialogForm}>
        <FormSummary control={control} title={tForms('summaryTitle')} />
        <Fieldset legend={t('clients')}>
          {entries.map((entry) => (
            <FormCheckbox
              key={entry.request.id}
              control={control}
              name={`chosen.${entry.request.id}`}
              label={entry.request.clientName}
              help={t('clientTerms', {
                // A year is text, never a number ICU would separate.
                year: String(entry.request.fiscalYear),
                due: format.dateTime(calendarDay(entry.request.dueDate), 'calendar'),
              })}
            />
          ))}
        </Fieldset>
        <FormTextArea
          control={control}
          name="note"
          label={t('note')}
          help={t('noteHelp')}
          count={t('noteCount', { used: note.length, limit: REMINDER_NOTE_MAX_LENGTH })}
          rules={{
            maxLength: { value: REMINDER_NOTE_MAX_LENGTH, message: t('noteTooLong', { limit: REMINDER_NOTE_MAX_LENGTH }) },
          }}
        />
      </form>
    </Dialog>
  );
}

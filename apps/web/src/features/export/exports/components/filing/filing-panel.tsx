'use client';

import type { ApiFailure, ReportValidationSummary } from '@easyesg/contracts';
import { Callout, Panel } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice } from '@/lib/notice';
import { markReportFiledAction } from '../../actions/actions';
import { EXPORTS_MESSAGES } from '../shared/exports-messages';
import styles from '../styles/exports.module.css';
import { FilingForm, type FilingFields } from './filing-form';
import { FilingOffer } from './filing-offer';

/** The panel's form is open or not, and an open one may hold why the last mark was refused — one value, not two. */
type FormState = { readonly open: false } | { readonly open: true; readonly failure: ApiFailure | null };

/**
 * *Mark as filed* (task 47.5; FR-41; `architecture.md` §12.5.6's task-47 row (4), (n)) — one card: what the mark is, and
 * the control that begins it once a file of the report has been exported (`FilingOffer`); opened, the form that asks the
 * day (`FilingForm`), today in the period's zone unless the reporter says otherwise. It holds what the two share — the
 * day, whether the form is open and why the last mark was refused. A mark that succeeded redraws the screen from the
 * server, where the mark replaces this panel.
 *
 * **The day is `react-hook-form`'s, bound through `@easyesg/ui/forms`** (root `CLAUDE.md`, "Form state is
 * `react-hook-form`"), held by the panel rather than the open form, so *not yet* and opening again keep the day the
 * reporter chose. It stays the native `required` the control always carried, with no rule of its own: the browser
 * refuses an empty day before the submit, so there is no message a summary could list.
 */
export function FilingPanel({
  reportId,
  exported,
  validation,
  today,
}: {
  readonly reportId: string;
  /** Whether any export of the report has completed (row (n)). */
  readonly exported: boolean;
  readonly validation: ReportValidationSummary | null;
  /** Today in the reporting period's zone, `YYYY-MM-DD` (NFR-34). */
  readonly today: string;
}) {
  const t = useTranslations(EXPORTS_MESSAGES);
  const titleId = useId();
  const [form, setForm] = useState<FormState>({ open: false });
  const { control, handleSubmit } = useForm<FilingFields>({ defaultValues: { filedOn: today } });
  const [marking, startMarking] = useTransition();

  const mark = handleSubmit(({ filedOn }) => {
    if (marking) return;
    setForm({ open: true, failure: null });
    startMarking(async () => {
      const outcome = await answerOrUnreachable(markReportFiledAction({ reportId, request: { filedOn } }));
      if (outcome.status !== API_OUTCOME.Ok) setForm({ open: true, failure: outcome });
    });
  });

  const failed =
    form.open && form.failure !== null
      ? failureNotice({ outcome: form.failure, unreachable: { title: t('filing.unreachable.title'), body: t('filing.unreachable.body') } })
      : null;

  return (
    <section aria-labelledby={titleId}>
      <Panel className={styles.panel}>
        <FilingOffer
          titleId={titleId}
          exported={exported}
          opened={form.open}
          onOpen={() => setForm({ open: true, failure: null })}
        />
        {form.open ? (
          <FilingForm
            control={control}
            validation={validation}
            marking={marking}
            failure={
              failed === null ? null : (
                <Callout intent={failed.intent} title={failed.title} action={failed.action}>
                  {failed.body}
                </Callout>
              )
            }
            onSubmit={(event) => void mark(event)}
            onCancel={() => setForm({ open: false })}
          />
        ) : null}
      </Panel>
    </section>
  );
}

import type { ReportValidationSummary } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { FormDateField } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import type { FormEvent, ReactNode } from 'react';
import type { Control } from 'react-hook-form';
import { EXPORTS_MESSAGES } from '../shared/exports-messages';
import styles from '../styles/exports.module.css';

/** The one field the form asks: the day the report was filed, `YYYY-MM-DD`. */
export interface FilingFields {
  readonly filedOn: string;
}

/**
 * The filing panel's form (task 47.5; `architecture.md` §12.5.6's task-47 row (4), (n)): what is being filed — the last
 * check's outstanding count, which gates nothing (182/27) — the day it was filed, and what marking does not do: the lock
 * alone freezes a report (row (2)). The day is the panel's to hold, so closing this and opening it again keeps it.
 *
 * No directive: drawn inside the filing panel, a client boundary already.
 */
export function FilingForm({
  control,
  validation,
  marking,
  failure,
  onSubmit,
  onCancel,
}: {
  readonly control: Control<FilingFields>;
  readonly validation: ReportValidationSummary | null;
  readonly marking: boolean;
  /** Why the last mark was refused, drawn above the acts. */
  readonly failure: ReactNode;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  readonly onCancel: () => void;
}) {
  const t = useTranslations(EXPORTS_MESSAGES);
  return (
    // `method="post"` so a submit that beats hydration never puts the date in the address (task 96, NFR-30).
    <form className={styles.filingForm} method="post" onSubmit={onSubmit}>
      <p className={`t-body-strong ${styles.note}`}>
        {validation === null ? t('filing.unchecked') : t('filing.summary', { outstanding: validation.outstanding })}
      </p>
      <FormDateField
        control={control}
        name="filedOn"
        label={t('filing.filedOn')}
        help={t('filing.filedOnHelp')}
        required
      />
      <p className={`t-body ${styles.note}`}>{t('filing.consequence')}</p>
      {failure}
      <div className={styles.commit}>
        <Button type="button" variant={BUTTON_VARIANT.SUBTLE} onClick={onCancel}>
          {t('filing.notYet')}
        </Button>
        <Button type="submit" variant={BUTTON_VARIANT.PRIMARY} aria-disabled={marking || undefined}>
          {t('filing.submit')}
        </Button>
      </div>
    </form>
  );
}

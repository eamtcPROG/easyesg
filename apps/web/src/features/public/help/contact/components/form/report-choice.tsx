'use client';

import { FormSelect } from '@easyesg/ui/forms';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo } from 'react';
import { useWatch, type Control, type UseFormGetValues, type UseFormSetValue } from 'react-hook-form';
import { sectionsOf, type ContactReport } from '../../tools/contact-reports';
import type { ContactFields } from '../../tools/contact-request';
import { CONTACT_MESSAGES } from '../shared/contact-messages';
import styles from '../shared/contact.module.css';

/** Where a module's name is worded — the wizard's own, so the form names a section as S-07 does. */
const MODULE_NAMES = 'organization.wizard.modules';

/**
 * S-34's report and section, for a signed-in member (tasks 69.5, 236; `architecture.md` §12.5.6's task-236 row (1)) —
 * both optional, *none* first, on one row as artboard 04 draws them. **The section is offered once a report is chosen,
 * narrowed to the modules its scope asks**, and a report changed to one whose scope does not ask the section chosen
 * clears it, so the form never holds a section its report cannot have.
 */
export function ReportChoice({
  control,
  reports,
  getValues,
  setValue,
}: {
  readonly control: Control<ContactFields>;
  readonly reports: readonly ContactReport[];
  readonly getValues: UseFormGetValues<ContactFields>;
  readonly setValue: UseFormSetValue<ContactFields>;
}) {
  const t = useTranslations(CONTACT_MESSAGES);
  const tModules = useTranslations(MODULE_NAMES);
  const reportId = useWatch({ control, name: 'report' });
  const chosen = reports.find((report) => report.id === reportId) ?? null;
  const scope = chosen?.scope ?? null;
  const sections = useMemo(() => (scope === null ? [] : sectionsOf(scope)), [scope]);

  useEffect(() => {
    const section = getValues('module');
    if (section !== '' && !(sections as readonly string[]).includes(section)) setValue('module', '');
  }, [sections, getValues, setValue]);

  return (
    <div className={styles.row}>
      <div className={styles.rowField}>
        <FormSelect
          control={control}
          name="report"
          label={t('report.label')}
          help={t('report.help')}
          options={[
            { value: '', label: t('report.none') },
            ...reports.map((report) => ({
              value: report.id,
              label: t('report.option', { entity: report.entityName, year: String(report.fiscalYear) }),
            })),
          ]}
        />
      </div>
      {chosen === null ? null : (
        <div className={styles.rowField}>
          <FormSelect
            control={control}
            name="module"
            label={t('module.label')}
            help={t('module.help')}
            options={[
              { value: '', label: t('module.none') },
              ...sections.map((code) => ({ value: code, label: t('module.option', { code, name: tModules(code) }) })),
            ]}
          />
        </div>
      )}
    </div>
  );
}

'use client';

import { Checkbox } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useWatch, type Control } from 'react-hook-form';
import type { ContactReport } from '../../tools/contact-reports';
import type { ContactFields } from '../../tools/contact-request';
import { CONTACT_MESSAGES } from '../shared/contact-messages';

/**
 * S-34's support access (task 238; `design_spec.md` S-34's *Support access*; `architecture.md` §12.5.6's task-238 row
 * (5)) — an Organization Administrator's choice to let support open the report the request names, read-only, for 24
 * hours. **Unavailable until a report is chosen**, since access opens that one report and no other, and the line beneath
 * names it. **Held by the form beside its fields rather than in them**, so it is never kept in the draft: access is
 * given as the request is sent, not remembered for a later one.
 */
export function AccessChoice({
  control,
  reports,
  granting,
  onChange,
}: {
  readonly control: Control<ContactFields>;
  readonly reports: readonly ContactReport[];
  readonly granting: boolean;
  readonly onChange: (granting: boolean) => void;
}) {
  const t = useTranslations(`${CONTACT_MESSAGES}.access`);
  const reportId = useWatch({ control, name: 'report' });
  const chosen = reports.find((report) => report.id === reportId) ?? null;

  return (
    <Checkbox
      label={t('label')}
      help={
        chosen === null
          ? t('unavailable')
          : t('help', { report: t('report', { entity: chosen.entityName, year: String(chosen.fiscalYear) }) })
      }
      checked={chosen !== null && granting}
      disabled={chosen === null}
      onChange={(event) => onChange(event.target.checked)}
    />
  );
}

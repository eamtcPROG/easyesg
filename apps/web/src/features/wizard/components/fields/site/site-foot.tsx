'use client';

import type { DisclosureField } from '@easyesg/contracts';
import { SAVE_STATE } from '@easyesg/ui';
import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { entityRoute } from '@/lib/routes';
import { syncStateOf, writeKey } from '../../../tools/autosave-state';
import type { PriorValue } from '../../../tools/comparatives';
import { PROVENANCE, type Provenance } from '../../../tools/site-foot';
import { confirmedWrite } from '../../../tools/values';
import { useAutosaveActions, useAutosaveSelector } from '../../providers/autosave-context';
import { EntityFieldLink } from '../../shared/entity-field-link';
import { CarriedNote } from '../field/carried-note';
import { FIELD_MESSAGES } from '../shared/step-messages';
import siteStyles from '../styles/site.module.css';
import styles from '../styles/step.module.css';
import { SiteDeclaration } from './site-declaration';
import { SiteHistory } from './site-history';
import { SiteLastYear } from './site-last-year';

/**
 * The foot of a site's card (task 292; `design_spec.md` S-07 as amended 22 Dec 2026): what a question's own foot holds,
 * said once for the five — where the answers came from while that is one place, the way to the company's record, last
 * year's, the history, and the one declaration at the end.
 *
 * **Carried answers are confirmed together** (FR-47 item 4): last year's site is one thing a reader looks at and says is
 * still true. Offered once nothing of the five is unsent, for a field's own reason (`field/step-field.tsx`).
 */
export function SiteFoot({
  reportId,
  entityId,
  fields,
  provenance,
  priorValues,
}: {
  readonly reportId: string;
  readonly entityId: string;
  readonly fields: readonly DisclosureField[];
  readonly provenance: Provenance | null;
  readonly priorValues: ReadonlyMap<string, PriorValue>;
}) {
  const t = useTranslations(FIELD_MESSAGES);
  const { change } = useAutosaveActions();
  const settled = useAutosaveSelector((state) =>
    fields.every((field) => syncStateOf(state, writeKey(field)) === SAVE_STATE.SAVED),
  );
  const carried = fields.filter((field) => field.carriedForward);

  return (
    <div className={siteStyles.foot}>
      {carried.length > 0 && settled ? (
        <div className={siteStyles.carried}>
          <CarriedNote onConfirm={() => carried.forEach((field) => change(confirmedWrite(field)))} />
        </div>
      ) : null}
      <div className={siteStyles.footRow}>
        {fields.some((field) => field.fromRecord) ? (
          <span className={siteStyles.source}>
            {provenance === PROVENANCE.RECORD ? <span className={siteStyles.tag}>{t('fromRecord')}</span> : null}
            <EntityFieldLink href={entityRoute(entityId)} className={styles.recordLink}>
              <Pencil aria-hidden="true" />
              {t('editRecord')}
            </EntityFieldLink>
          </span>
        ) : provenance === PROVENANCE.CARRIED ? (
          <span className={siteStyles.tag}>{t('carried')}</span>
        ) : null}
        <SiteLastYear fields={fields} priorValues={priorValues} />
        <SiteHistory reportId={reportId} fields={fields} />
        <div className={siteStyles.declare}>
          <SiteDeclaration fields={fields} />
        </div>
      </div>
    </div>
  );
}

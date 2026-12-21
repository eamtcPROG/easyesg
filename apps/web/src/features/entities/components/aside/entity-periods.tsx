'use client';

import { RecordAsideSection, TextLink } from '@easyesg/ui';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PeriodStandingChip } from '@/features/periods/components/shared/period-standing-chip';
import { PERIODS_MESSAGES } from '@/features/periods/components/shared/periods-messages';
import { PERIODS_FROM } from '@/lib/periods-from';
import { entityPeriodsRoute, periodRoute } from '@/lib/routes';
import { GuardedLink } from '@/shared/leave-guard';
import { OnwardLink } from '@/shared/onward-link';
import { PERIODS_NAMED, newestPeriods, type EntityPeriod } from '../../tools/entity-periods';
import { ENTITIES_MESSAGES } from '../shared/entity-messages';
import styles from '../styles/entities.module.css';

/**
 * *Periods on this entity* — **the record's way into S-14** (`design_spec.md` §5, S-13's exits). Each year leads to its
 * period, and the link beneath to the entity's whole list, which is where a period is opened. Both say they came from
 * the entity, so S-14's way back returns here (`periods-from.ts`).
 *
 * **Drawn for every stored entity, archived included**: an archived entity's periods and filed reports survive it
 * (FR-20), so they stay one press away. **Its links ask before leaving unsaved changes**, as the back bar does
 * (`shared/leave-guard.tsx`) — a press inside the record should not cost the record's edits.
 *
 * `periods` is null when they could not be read, and the section says so rather than claiming there are none; its link
 * still leads to the list either way.
 */
export function EntityPeriods({
  entityId,
  periods,
}: {
  readonly entityId: string;
  readonly periods: readonly EntityPeriod[] | null;
}) {
  const t = useTranslations(`${ENTITIES_MESSAGES}.periods`);
  const tPeriods = useTranslations(PERIODS_MESSAGES);
  const { named, more } = newestPeriods({ periods: periods ?? [], named: PERIODS_NAMED.PANEL });

  return (
    <RecordAsideSection id="entity-periods" heading={t('panelTitle')}>
      {periods === null ? <p>{t('unavailable')}</p> : null}
      {periods?.length === 0 ? <p>{t('panelNone')}</p> : null}

      {named.length > 0 ? (
        <ul className={styles.periodList}>
          {named.map((period) => (
            <li key={period.id} className={styles.periodItem}>
              <TextLink asChild className={styles.periodLink}>
                <GuardedLink href={periodRoute({ entityId, periodId: period.id, from: PERIODS_FROM.ENTITY })}>
                  {period.fiscalYear}
                </GuardedLink>
              </TextLink>
              <PeriodStandingChip standing={period.standing} />
              {/* What says the row leads on, in the underline's place (UX-102); `OnwardLink`'s, at the row's end. */}
              <ChevronRight className={styles.periodChevron} aria-hidden="true" />
            </li>
          ))}
        </ul>
      ) : null}
      {more > 0 ? <p className={styles.quiet}>{t('more', { count: more })}</p> : null}

      {/* Named as S-14 names itself, so the link says where it lands — the breadcrumb's rule for its step back. */}
      <OnwardLink href={entityPeriodsRoute(entityId, PERIODS_FROM.ENTITY)} linkComponent={GuardedLink}>
        {tPeriods('title')}
      </OnwardLink>
    </RecordAsideSection>
  );
}

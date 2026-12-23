import { getTranslations } from 'next-intl/server';
import { FILING_STEP, type FilingStep } from '../../../tools/filing-step';
import { OVERVIEW_MESSAGES } from './overview-messages';
import styles from '../../styles/home.module.css';

/**
 * Why a filing offers no way to start its report (UX-13; `tools/filing-step.ts`) — in `shared/` because both regions
 * that end in one draw it.
 */
export async function FilingBarred({
  kind,
}: {
  readonly kind: Exclude<FilingStep['kind'], typeof FILING_STEP.OPEN | typeof FILING_STEP.START>;
}) {
  const t = await getTranslations(OVERVIEW_MESSAGES);
  return (
    <span className={`t-caption ${styles.muted}`}>
      {kind === FILING_STEP.ENTITY_ARCHIVED ? t('entityArchived') : t('periodLocked')}
    </span>
  );
}

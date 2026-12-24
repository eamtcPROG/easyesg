import { StatusChip } from '@easyesg/ui';
import { Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PERIOD_STANDING, PERIOD_STANDING_MEANING, type PeriodStanding as Standing } from '../../tools/periods';
import { PERIODS_MESSAGES } from './periods-messages';

/**
 * A period's standing as its pill — *Open*, or *Locked* with a lock before the word. In `shared/` because the list, the
 * record's title and S-13's side column all say it, and a period that reads one way in its list and another on its
 * entity would be two facts.
 */
export function PeriodStandingChip({ standing }: { readonly standing: Standing }) {
  const t = useTranslations(`${PERIODS_MESSAGES}.standing`);
  return (
    <StatusChip meaning={PERIOD_STANDING_MEANING[standing]}>
      {standing === PERIOD_STANDING.LOCKED ? <Lock aria-hidden="true" /> : null}
      {t(standing)}
    </StatusChip>
  );
}

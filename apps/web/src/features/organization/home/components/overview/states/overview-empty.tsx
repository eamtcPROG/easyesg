import { Button, EmptyState } from '@easyesg/ui';
import type { AccountMembership } from '@easyesg/contracts';
import { FilePlus } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { mayWrite } from '@/lib/membership';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { OverviewRegion } from '../shared/overview-region';
import { OVERVIEW_MESSAGES } from '../shared/overview-messages';
import styles from '../../styles/home.module.css';

/**
 * §8.1's `empty — first use` for the whole overview: a company with nothing yet, so none of UX-6's three questions has
 * anything to answer (task 312).
 *
 * **It says what a report is and offers the one act that starts one**, which leads to the page that asks for everything
 * the report needs — its year included, so nothing has to be set up first. It says the work is saved, because that is
 * what somebody deciding whether to begin now wants to know.
 *
 * **Its label is its own.** *Everything* is a question about filings that exist, and a reader who has none is being shown
 * where to begin.
 */
export async function OverviewEmpty({
  membership,
}: {
  readonly membership: AccountMembership | null;
}) {
  const t = await getTranslations(`${OVERVIEW_MESSAGES}.empty`);

  return (
    // The first of the board's slots, since it replaces all three questions.
    <OverviewRegion heading={t('label')} place={styles.leadRegion}>
      <div className={styles.firstReport}>
        <EmptyState
          icon={<FilePlus />}
          title={t('title')}
          action={
            // FR-25: a view-only membership sees the same teaching and is offered no write.
            mayWrite(membership) ? (
              <Button asChild>
                <Link href={ROUTES.REPORT_NEW}>{t('action')}</Link>
              </Button>
            ) : null
          }
        >
          {t('body')}
        </EmptyState>
      </div>
    </OverviewRegion>
  );
}

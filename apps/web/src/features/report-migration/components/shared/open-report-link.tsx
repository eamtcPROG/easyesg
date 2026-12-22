import { TextLink } from '@easyesg/ui';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { reportRoute } from '@/lib/routes';
import { MIGRATION_MESSAGES } from './migration-messages';
import styles from './migration.module.css';

/**
 * The way on from S-49 — to the report itself, beneath the two decisions and beneath every answer that ends them, which is
 * why it is in `shared/`: the review and two of the states draw it. **Directive-free and not async**, so a state drawn on
 * the server and one drawn after a decision in the browser are the same link.
 */
export function OpenReportLink({ reportId }: { readonly reportId: string }) {
  const t = useTranslations(MIGRATION_MESSAGES);
  return (
    <TextLink asChild>
      <Link href={reportRoute(reportId)} className={styles.openReport}>
        {t('open')}
        <ArrowRight aria-hidden="true" />
      </Link>
    </TextLink>
  );
}

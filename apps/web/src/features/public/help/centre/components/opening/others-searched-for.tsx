import type { Locale } from '@easyesg/i18n';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { helpOriginQuery } from '@/lib/help-origin';
import { ROUTES } from '@/lib/routes';
import { helpLanguageQuery } from '../../../shared/help-language';
import { HELP_CENTRE_MESSAGES } from '../shared/help-centre-messages';
import styles from './opening.module.css';

/**
 * *Others searched for* beneath a member's search (task 232; artboard 01; `architecture.md` §12.5.6's task-232 row (5)) —
 * the searches an operator chose on A-23, as they wrote them, each a link that searches its words in the help's language.
 * **Nothing here is ranked from what readers typed**: a reader's words reach this line only through an operator's choice.
 * None chosen draws nothing; artboard 02 draws none for a visitor, whose opening never renders this.
 */
export async function OthersSearchedFor({
  labels,
  content,
  page,
  origin,
}: {
  /** The chosen searches, in the order chosen. */
  readonly labels: readonly string[];
  readonly content: Locale;
  readonly page: Locale;
  /** Where the reader opened the help from (task 235), carried on — `null` for none. */
  readonly origin: string | null;
}) {
  if (labels.length === 0) return null;
  const t = await getTranslations(HELP_CENTRE_MESSAGES);
  const language = helpLanguageQuery({ content, page });

  return (
    <div className={styles.others}>
      <p id="help-others" className={styles.othersLabel}>
        {t('others')}
      </p>
      <ul aria-labelledby="help-others" className={styles.chips}>
        {labels.map((label) => (
          <li key={label}>
            <Link href={{ pathname: ROUTES.HELP_CENTRE, query: { ...language, ...helpOriginQuery(origin), q: label } }} className={styles.chip}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

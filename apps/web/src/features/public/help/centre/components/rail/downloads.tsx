import type { HelpDownload } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { getTranslations } from 'next-intl/server';
import pageStyles from '../../../shared/help-page.module.css';
import { helpDownloadHref } from '../../tools/help-downloads';
import { CARDS_FOR, type CardsFor } from '../shared/cards-for';
import { HELP_CENTRE_MESSAGES } from '../shared/help-centre-messages';
import styles from './rail.module.css';

/**
 * *Take away with you* and *Free to download* (task 234; artboards 01 and 02; `architecture.md` §12.5.6's task-234 row
 * (5)) — the files the help centre offers, each row a link that saves one. **The same three for both readers**: a
 * member's rows add a PDF's pages, a visitor's name the format alone, as each artboard draws them. The titles and the
 * files are in the help's language, the heading and the format in the interface's, so a row says its language where
 * the two differ (WCAG 2.2 3.1.2).
 */
export async function Downloads({
  downloads,
  page,
  drawnFor,
}: {
  readonly downloads: readonly HelpDownload[];
  readonly page: Locale;
  readonly drawnFor: CardsFor;
}) {
  const t = await getTranslations(HELP_CENTRE_MESSAGES);
  const member = drawnFor === CARDS_FOR.MEMBER;

  return (
    <section aria-labelledby="help-downloads" className={pageStyles.card}>
      <div className={styles.downloadsHead}>
        <h2 id="help-downloads" className={pageStyles.eyebrow}>
          {member ? t('downloads.member') : t('downloads.visitor')}
        </h2>
      </div>
      <ul className={pageStyles.rows}>
        {downloads.map((download) => {
          const format = t('downloads.format', { format: download.format });
          return (
            <li key={download.key}>
              <a
                className={styles.download}
                href={helpDownloadHref({ key: download.key, locale: download.locale })}
                download
              >
                <span className={styles.downloadTitle} lang={download.locale === page ? undefined : download.locale}>
                  {download.title}
                </span>
                <span className={styles.downloadDetail}>
                  {member && download.pages !== null ? t('downloads.paged', { format, pages: download.pages }) : format}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

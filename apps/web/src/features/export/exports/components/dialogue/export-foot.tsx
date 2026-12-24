import { Clock } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { EXPORTS_MESSAGES } from '../shared/exports-messages';
import styles from '../styles/exports.module.css';

/**
 * The dialogue's foot (task 291): the file about to be made, named from the two decisions above it, and that making it
 * keeps nobody waiting — said here, beside the act, rather than in the screen's opening line. The act is the dialogue's,
 * and is absent while a warning above carries its own.
 *
 * No directive: drawn inside the dialogue, a client boundary already.
 */
export function ExportFoot({ file, action }: { readonly file: ReactNode; readonly action: ReactNode }) {
  const t = useTranslations(EXPORTS_MESSAGES);
  return (
    <div className={styles.foot}>
      <span className={styles.footIcon} aria-hidden="true">
        <Clock />
      </span>
      <div className={styles.footWords}>
        <p className={styles.footFile}>{file}</p>
        <p className={styles.footNote}>{t('dialogue.fileNote')}</p>
      </div>
      {action}
    </div>
  );
}

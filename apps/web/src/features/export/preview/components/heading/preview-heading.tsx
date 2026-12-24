import type { Locale } from '@easyesg/i18n';
import { Info } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { PREVIEW_MESSAGES } from '../shared/preview-messages';
import styles from '../styles/preview.module.css';
import { PreviewLanguage } from './preview-language';

/**
 * S-10's heading (task 43.2): what the screen is, that nothing leaves the platform from it (UC-41) — a small note of its
 * own, since it answers a worry rather than describing the screen (task 291) — and, where the reader may preview, the
 * document's language.
 */
export async function PreviewHeading(props: { readonly reportId: string; readonly language: Locale | null }) {
  const t = await getTranslations(PREVIEW_MESSAGES);
  return (
    <>
      <div className={styles.head}>
        <h1 className={styles.title}>{t('heading')}</h1>
        <p className={styles.lede}>{t('lede')}</p>
      </div>
      <p className={styles.note}>
        <Info aria-hidden="true" className={styles.noteIcon} />
        {t('note')}
      </p>
      {props.language === null ? null : <PreviewLanguage reportId={props.reportId} language={props.language} />}
    </>
  );
}

'use client';

import { Check, Minus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PROFILE_MESSAGES } from '../shared/profile-messages';
import styles from '../styles/notices.module.css';

/**
 * Whether a notice arrives on a channel, where the reader has no say in it (task 289): a tick or a dash, and the words
 * for each, since neither glyph is one a screen reader says usefully.
 */
export function NoticeMark({ sent }: { readonly sent: boolean }) {
  const t = useTranslations(`${PROFILE_MESSAGES}.notifications.always`);

  return (
    <>
      {sent ? (
        <Check className={styles.tick} aria-hidden="true" />
      ) : (
        <Minus className={styles.dash} aria-hidden="true" />
      )}
      <span className={styles.visuallyHidden}>{sent ? t('sent') : t('notSent')}</span>
    </>
  );
}

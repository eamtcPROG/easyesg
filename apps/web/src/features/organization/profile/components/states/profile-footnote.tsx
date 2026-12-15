import { getTranslations } from 'next-intl/server';
import { PROFILE_MESSAGES } from '../shared/profile-messages';
import styles from '../styles/organization-profile.module.css';

/** What S-15 holds, said beneath a state that draws no form to say it: the record's own summary, in its failed arms. */
export async function ProfileFootnote() {
  const t = await getTranslations(PROFILE_MESSAGES);
  return <p className={`t-caption ${styles.footnote}`}>{t('lede')}</p>;
}

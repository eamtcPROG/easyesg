'use client';

import type { AccountProfile } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { PROFILE_MESSAGES } from '../shared/profile-messages';
import styles from '../styles/profile.module.css';

/**
 * *Your team sees you as …* (UX-137; task 289) — the name and the initials every other surface shows for this account.
 *
 * **What the api derived for what is stored**, not a preview computed here: the rule lives in the api's
 * `display-name.ts`, and a second copy in the browser would be free to disagree with it. It changes once a save lands,
 * which is when every other surface changes too.
 */
export function ShownName({ profile }: { readonly profile: Pick<AccountProfile, 'displayName' | 'monogram'> }) {
  const t = useTranslations(PROFILE_MESSAGES);

  return (
    <div className={styles.shown}>
      {profile.monogram ? (
        <span className={styles.monogram} aria-hidden="true">
          {profile.monogram}
        </span>
      ) : null}
      <div>
        <p className={styles.shownLabel}>{t('identity.shownAs')}</p>
        <p className={styles.shownName}>{profile.displayName}</p>
      </div>
    </div>
  );
}

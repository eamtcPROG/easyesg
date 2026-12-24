'use client';

import { Clock, KeyRound, Smartphone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { FACTOR_MESSAGES } from '../shared/credentials-messages';
import styles from '../styles/credentials.module.css';

/**
 * *What you need* (`design_spec.md` S-28; task 289) — said beside the password, before the enrolment starts: its second
 * step shows a key once and its third shows codes once, and a reader who meets either without a phone or a place to keep
 * them has to begin again.
 */
export function EnrolmentNeeds() {
  const t = useTranslations(`${FACTOR_MESSAGES}.needs`);

  return (
    <div className={styles.needs}>
      <h4 className={styles.needsHeading}>{t('heading')}</h4>
      <ul className={styles.needsList}>
        <li>
          <Smartphone aria-hidden="true" />
          {t('phone')}
        </li>
        <li>
          <KeyRound aria-hidden="true" />
          {t('place')}
        </li>
        <li>
          <Clock aria-hidden="true" />
          {t('time')}
        </li>
      </ul>
    </div>
  );
}

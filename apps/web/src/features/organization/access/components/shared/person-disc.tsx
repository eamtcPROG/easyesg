import { User } from 'lucide-react';
import { useLocale } from 'next-intl';
import { personInitials } from '../../tools/person-initials';
import styles from '../styles/access.module.css';

/**
 * A colleague's initials beside their name (task 289), or a person's outline where the account gave none (UX-137).
 * Hidden from assistive technology: the name it stands for is read next to it.
 *
 * **In `components/shared/` on its admission test**: *People*'s rows, a firm's page and a monitoring organization's.
 */
export function PersonDisc({ name }: { readonly name: string }) {
  const initials = personInitials({ name, locale: useLocale() });

  return (
    <span aria-hidden="true" className={styles.disc}>
      {initials === '' ? <User className={styles.discIcon} /> : initials}
    </span>
  );
}

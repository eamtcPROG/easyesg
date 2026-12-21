import { useTranslations } from 'next-intl';
import { isLastAdministrator, type AccessRow } from '../../../tools/access';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import { usePeople } from '../../shared/people-context';
import styles from '../../styles/access.module.css';

/**
 * What a row's person may do, in words (task 289) — it is changed from the row's ⋯, where each role says what it is for.
 * It was a select in the cell until then, and a list of people read as a form with one field per person.
 *
 * **The only administrator's says so** (FR-60): it is why their role cannot be changed and their access cannot be taken
 * away, and it is worth knowing before opening the menu that refuses both.
 */
export function RoleCell({ row }: { readonly row: AccessRow }) {
  const t = useTranslations(ACCESS_MESSAGES);
  const { page } = usePeople();

  return (
    <span className={styles.lines}>
      <span>{t(`roles.${row.role}`)}</span>
      {isLastAdministrator({ administrators: page.administrators, row }) ? (
        <span className={styles.sub}>{t('onlyAdministrator')}</span>
      ) : null}
    </span>
  );
}

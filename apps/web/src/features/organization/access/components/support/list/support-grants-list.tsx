import type { OrganizationSupportAccessEntry } from '@easyesg/contracts';
import styles from '../../styles/access.module.css';
import { SupportGrantEntry } from './support-grant-entry';

/** The page of grants, one entry each, newest first as the api ordered them (task 238). */
export function SupportGrantsList({
  entries,
  now,
}: {
  readonly entries: readonly OrganizationSupportAccessEntry[];
  readonly now: Date;
}) {
  return (
    <ul className={styles.grants}>
      {entries.map((entry) => (
        <li key={entry.id} className={styles.grant}>
          <SupportGrantEntry entry={entry} now={now} />
        </li>
      ))}
    </ul>
  );
}

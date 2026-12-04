import type { ClientAccessEntry } from '@easyesg/contracts';
import styles from '../../styles/access.module.css';
import { AdvisorAccessEntry } from './advisor-access-entry';

/** The region's entries, one per firm, in the api's order: waiting first, then granted, then declined (task 119.2). */
export function AdvisorAccessList({ entries }: { readonly entries: readonly ClientAccessEntry[] }) {
  return (
    <ul className={styles.grants}>
      {entries.map((entry) => (
        <li key={entry.id} className={styles.grant}>
          <AdvisorAccessEntry entry={entry} />
        </li>
      ))}
    </ul>
  );
}

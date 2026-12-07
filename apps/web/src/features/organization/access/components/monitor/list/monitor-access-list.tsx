import type { MonitoringAccessEntry } from '@easyesg/contracts';
import styles from '../../styles/access.module.css';
import { MonitorAccessEntry } from './monitor-access-entry';

/** The region's entries, one per monitoring organization, in the api's order: waiting, granted, declined (task 246.2). */
export function MonitorAccessList({ entries }: { readonly entries: readonly MonitoringAccessEntry[] }) {
  return (
    <ul className={styles.grants}>
      {entries.map((entry) => (
        <li key={entry.id} className={styles.grant}>
          <MonitorAccessEntry entry={entry} />
        </li>
      ))}
    </ul>
  );
}

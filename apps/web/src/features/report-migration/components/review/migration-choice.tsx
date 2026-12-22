import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from '../shared/migration.module.css';

/**
 * One decision as a card (task 291): where it leads, what it leaves the report as, what it costs where it costs anything,
 * and the act at its foot — level with the other card's, however long either one's words run.
 */
export function MigrationChoice({
  icon,
  title,
  aboutId,
  about,
  loss,
  action,
}: {
  readonly icon: ReactNode;
  readonly title: ReactNode;
  /** The id the act names as its description: what it leaves and what it costs. */
  readonly aboutId: string;
  readonly about: ReactNode;
  readonly loss?: ReactNode;
  readonly action: ReactNode;
}) {
  return (
    <div className={styles.choice}>
      <div className={styles.choiceHead}>
        <span className={styles.choiceIcon} data-costs={loss === undefined ? undefined : true} aria-hidden="true">
          {icon}
        </span>
        <h3 className={styles.blockTitle}>{title}</h3>
      </div>
      <div id={aboutId} className={styles.choiceAbout}>
        <p className={styles.choiceText}>{about}</p>
        {loss === undefined ? null : (
          <p className={styles.choiceLoss}>
            <TriangleAlert aria-hidden="true" />
            {loss}
          </p>
        )}
      </div>
      <div className={styles.choiceAction}>{action}</div>
    </div>
  );
}

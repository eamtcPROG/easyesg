'use client';

import type { NaceCodeMatch } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import type { Ref } from 'react';
import { isSuperseded } from '../../../tools/activity-revision';
import { ENTITY_RECORD_MESSAGES } from '../../shared/entity-messages';
import styles from '../../styles/entities.module.css';
import { RemoveButton } from '../shared/remove-button';
import { EarlierActivity } from './earlier-activity';

/**
 * The activities the entity holds, each by its code and its name in the classifier it was chosen from, with its removal —
 * and, for one of an earlier classifier, what it became beneath it (task 297).
 *
 * **The list takes focus where a replacement took the control the reader pressed** — `ref`, given by the picker, which
 * knows when — so a keyboard reader goes on from the activities rather than from the top of the page.
 */
export function ActivityList({
  ref,
  activities,
  onReplaceAction,
  onRemoveAction,
}: {
  readonly ref: Ref<HTMLUListElement>;
  readonly activities: readonly NaceCodeMatch[];
  readonly onReplaceAction: (replacement: { readonly replaced: string; readonly chosen: string }) => void;
  /** The key of the activity removed. */
  readonly onRemoveAction: (key: string) => void;
}) {
  const t = useTranslations(`${ENTITY_RECORD_MESSAGES}.identity`);

  if (activities.length === 0) return <p className={styles.activitiesNone}>{t('activityNone')}</p>;

  return (
    <ul ref={ref} tabIndex={-1} aria-label={t('activityList')} className={styles.activities}>
      {activities.map((activity) => (
        <li key={activity.key} className={styles.activityItem}>
          <div className={styles.activityRow}>
            <span className={styles.activityCode} translate="no">
              {activity.code}
            </span>
            <span className={styles.activityName}>{activity.label}</span>
            <RemoveButton
              word={t('activityRemoveShort')}
              name={t('activityRemove', { activity: activity.label })}
              onRemoveAction={() => onRemoveAction(activity.key)}
            />
          </div>
          {isSuperseded(activity) ? (
            <div className={styles.activityEarlier}>
              <EarlierActivity
                activity={activity}
                onChooseAction={(chosen) => onReplaceAction({ replaced: activity.key, chosen })}
              />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

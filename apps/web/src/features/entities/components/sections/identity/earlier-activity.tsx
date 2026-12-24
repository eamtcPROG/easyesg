'use client';

import { Select } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { clearSuccessor, type SupersededActivity } from '../../../tools/activity-revision';
import { ENTITY_RECORD_MESSAGES } from '../../shared/entity-messages';
import styles from '../../styles/entities.module.css';

/**
 * What one activity of an earlier classifier became, beneath its old name (task 297; project owner, 23 Dec 2026) — the
 * one activity that replaced it, the several it was split into for the administrator to choose among, or that the
 * correspondence does not say.
 *
 * **A split one is chosen here and never guessed**: 56.10 became restaurants and mobile food service, and only the
 * entity knows which it runs. An entity that does more than one adds the others through the search, which its help says.
 */
export function EarlierActivity({
  activity,
  onChooseAction,
}: {
  readonly activity: SupersededActivity;
  /** The key of the successor chosen. */
  readonly onChooseAction: (chosen: string) => void;
}) {
  const t = useTranslations(`${ENTITY_RECORD_MESSAGES}.identity.earlier`);
  const successor = clearSuccessor(activity);

  if (successor !== null) {
    return (
      <p className={styles.activityBecame}>
        <span className={styles.quiet}>{t('became')}</span>
        <span className={styles.activityCode} translate="no">
          {successor.code}
        </span>
        <span className={styles.activityName}>{successor.label}</span>
      </p>
    );
  }

  if (activity.successors.length === 0) {
    return <p className={styles.activityBecame}>{t('unknown')}</p>;
  }

  return (
    <Select
      label={t('split', { code: activity.code })}
      help={t('splitHelp')}
      placeholder={t('splitPlaceholder')}
      options={activity.successors.map(({ key, code, label }) => ({ value: key, label, description: code }))}
      onValueChange={onChooseAction}
    />
  );
}

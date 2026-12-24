'use client';

import { Switch } from '@easyesg/ui';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import styles from './answered-card.module.css';

/**
 * *3 of 16 answered* above a step's questions, and *Show only what's left* beside it (task 290; `design_spec.md` S-07 as
 * amended 22 Dec 2026).
 *
 * **The switch stays while it is on**, everything answered or not: it is the only way back to the questions it hid. The
 * bar repeats the sentence and is drawn for the eye alone.
 *
 * Only what it draws reaches it — the counting is `tools/answered.ts`'s, and what the switch hides is the step's.
 */
export function AnsweredCard({
  asked,
  answered,
  filtering,
  onFilter,
}: {
  readonly asked: number;
  readonly answered: number;
  readonly filtering: boolean;
  readonly onFilter: (filtering: boolean) => void;
}) {
  const t = useTranslations('organization.wizard.answered');
  if (asked === 0) return null;
  const complete = answered === asked;

  return (
    <div className={styles.card}>
      {complete ? (
        <p className={styles.complete}>
          <Check className={styles.tick} aria-hidden="true" />
          {t('all', { total: asked })}
        </p>
      ) : (
        <div className={styles.progress}>
          <p className={styles.line}>
            <strong className={styles.count}>{t('of', { answered, total: asked })}</strong>{' '}
            <span>{t('left', { left: asked - answered })}</span>
          </p>
          <div className={styles.bar} aria-hidden="true">
            <span className={styles.done} style={{ inlineSize: `${(answered / asked) * 100}%` }} />
          </div>
        </div>
      )}
      {complete && !filtering ? null : <Switch label={t('filter')} checked={filtering} onCheckedChange={onFilter} />}
    </div>
  );
}

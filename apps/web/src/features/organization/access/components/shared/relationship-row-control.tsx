'use client';

import { RELATIONSHIP_STATE, type RelationshipState } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import styles from '../styles/access.module.css';
import { RELATIONSHIP_MESSAGES } from './relationship-messages';

/**
 * The one control a firm's or a monitoring organization's row carries (task 289): **a waiting request asks for an
 * answer**, so it is the row's filled button and opens the dialogue over the list; **a grant has a page**, so it is a
 * link there; a decline carries nothing. Named for whose row it is, since every row says the same word.
 *
 * **Not `RowActions`**: that keeps a slot for a row's overflow, and no row of these tables has one, so every control
 * would stand an empty button short of the table's edge.
 *
 * **In `shared/` because both tables' rows end in it.**
 */
export function RelationshipRowControl({
  state,
  name,
  href,
  onAnswerAction,
}: {
  readonly state: RelationshipState;
  readonly name: string;
  /** The grant's page. */
  readonly href: string;
  readonly onAnswerAction: () => void;
}) {
  const t = useTranslations(RELATIONSHIP_MESSAGES);

  if (state === RELATIONSHIP_STATE.PENDING) {
    return (
      <span className={styles.rowControl}>
        <Button type="button" aria-label={t('answerNamed', { name })} onClick={onAnswerAction}>
          {t('answer')}
        </Button>
      </span>
    );
  }
  if (state !== RELATIONSHIP_STATE.ACTIVE) return null;

  return (
    <span className={styles.rowControl}>
      <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
        <Link href={href} aria-label={t('openNamed', { name })}>
          {t('open')}
        </Link>
      </Button>
    </span>
  );
}

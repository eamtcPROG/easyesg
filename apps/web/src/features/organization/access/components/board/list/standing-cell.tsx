'use client';

import { StatusChip, STATUS_MEANING, type StatusMeaning } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_STANDING, type AccessRow, type AccessStanding } from '../../../tools/access';
import { ACCESS_MESSAGES } from '../../shared/access-messages';
import styles from '../../styles/access.module.css';

/** A lapsed invitation is over, as every ending is (`design_spec.md` §11.5, task 286): its row's *Resend* says what next. */
const STANDING_MEANING: Record<AccessStanding, StatusMeaning> = {
  [ACCESS_STANDING.ACTIVE]: STATUS_MEANING.DONE,
  [ACCESS_STANDING.INVITED]: STATUS_MEANING.WAITING,
  [ACCESS_STANDING.INVITATION_EXPIRED]: STATUS_MEANING.INACTIVE,
};

/**
 * The standing column: where a row sits in the access lifecycle, and — since task 51.4 — whether its
 * address still reaches anyone.
 *
 * **Two chips, not one, because they answer different questions** (FR-171; §12.5.6's task-51.4 row).
 * A standing is one of three and exactly one is true; suppression cuts across all three. Folding it in
 * would force *invited* and *undeliverable* to be a choice, and the row that most needs saying — an
 * invitation to a mailbox that hard-bounced, whose acceptance can never arrive — is precisely the one
 * that says both.
 *
 * **Both are read off the row, never recomputed** (task 131's rule): the server derived the standing in
 * the statement that filtered on it, and only the api can see the suppression list at all.
 */
export function StandingCell({ row }: { readonly row: AccessRow }) {
  const t = useTranslations(ACCESS_MESSAGES);

  return (
    <span className={styles.chips}>
      <StatusChip meaning={STANDING_MEANING[row.standing]}>{t(`standings.${row.standing}`)}</StatusChip>
      {row.emailSuppressed ? <StatusChip meaning={STATUS_MEANING.ATTENTION}>{t('suppressed')}</StatusChip> : null}
    </span>
  );
}

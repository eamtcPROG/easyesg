'use client';

import { Button, BUTTON_VARIANT, Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { NamedClient } from '../../tools/board';
import type { BoardRetryState } from '../../tools/board-retry';
import { BOARD_MESSAGES } from '../shared/board-messages';
import styles from '../shared/board.module.css';

/**
 * The clients whose read failed (§8.1's *partial*; D-15), above a board that stands without them: each named, with a
 * retry of its own, and said again beside its button where the retry read nothing either. **The retries are the list's**
 * (`board-retry.ts`), since an answer arriving moves rows as well as this note. Draws nothing where every client was read.
 */
export function BoardClientsMissing({
  clients,
  retry,
  onRetryAction,
}: {
  readonly clients: readonly NamedClient[];
  readonly retry: BoardRetryState;
  readonly onRetryAction: (clientOrganizationId: string) => void;
}) {
  const t = useTranslations(BOARD_MESSAGES);
  if (clients.length === 0) return null;

  return (
    <Callout
      intent={CALLOUT_INTENT.WARNING}
      title={t('missing.title')}
      // Each client's retry is its own, in the list below the body.
      action={null}
    >
      <p>{t('missing.body')}</p>
      <ul className={styles.named}>
        {clients.map((client) => {
          const name = client.clientName ?? t('unnamed');
          return (
            <li key={client.clientOrganizationId} className={styles.namedItem}>
              <Button
                variant={BUTTON_VARIANT.SECONDARY}
                busy={retry.pending === client.clientOrganizationId}
                disabled={retry.pending !== null && retry.pending !== client.clientOrganizationId}
                onClick={() => onRetryAction(client.clientOrganizationId)}
              >
                {t('missing.retry', { client: name })}
              </Button>
              {retry.stillMissing.includes(client.clientOrganizationId) ? (
                <span role="status">{t('missing.stillMissing', { client: name })}</span>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Callout>
  );
}

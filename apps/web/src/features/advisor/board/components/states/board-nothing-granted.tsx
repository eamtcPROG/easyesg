'use client';

import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import type { NamedClient } from '../../tools/board';
import { BOARD_MESSAGES } from '../shared/board-messages';
import styles from '../shared/board.module.css';

/**
 * The clients whose grant opens nothing (182/148), named above the rows they have none of. Draws nothing where every
 * grant opens something.
 */
export function BoardNothingGranted({ clients }: { readonly clients: readonly NamedClient[] }) {
  const t = useTranslations(BOARD_MESSAGES);
  if (clients.length === 0) return null;

  return (
    <Callout
      intent={CALLOUT_INTENT.INFO}
      title={t('nothingGranted.title')}
      // The client chooses what to open; there is nothing here for the firm to do.
      action={null}
    >
      <p>{t('nothingGranted.body')}</p>
      <ul className={styles.named}>
        {clients.map((client) => (
          <li key={client.clientOrganizationId}>{client.clientName ?? t('unnamed')}</li>
        ))}
      </ul>
    </Callout>
  );
}

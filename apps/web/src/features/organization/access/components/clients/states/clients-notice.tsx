'use client';

import { useTranslations } from 'next-intl';
import type { ClientsState } from '../../../tools/firm-staff';
import { ACCESS_MESSAGES } from '../../shared/access-messages';

/**
 * The client choice with nothing to choose (task 116.6): the firm's clients unreadable, an address naming nobody whose
 * clients may be chosen, or a firm with no client yet — each one sentence saying why and what to do, framed by the
 * dialogue as the reminder's states are.
 */
export function ClientsNotice({ state }: { readonly state: ClientsState }) {
  const t = useTranslations(`${ACCESS_MESSAGES}.clientsDialog.${state}`);
  return <p className="t-body">{t('body')}</p>;
}

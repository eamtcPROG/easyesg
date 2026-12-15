'use client';

import { useTranslations } from 'next-intl';
import type { ClientsDialog, ClientsState } from '../../../tools/firm-staff';
import { ACCESS_MESSAGES } from '../../shared/access-messages';

/**
 * The client choice with nothing to choose (task 116.6): the firm's clients unreadable, an address naming nobody whose
 * clients may be chosen, or a firm with no client yet — each one sentence saying why and what to do, framed by the
 * dialogue as the reminder's states are. **In the words of whose people they are** (task 245.3): a firm's colleague's, or
 * a monitor's officer's.
 */
export function ClientsNotice({ state, dialog }: { readonly state: ClientsState; readonly dialog: ClientsDialog }) {
  const t = useTranslations(`${ACCESS_MESSAGES}.${dialog}.${state}`);
  return <p className="t-body">{t('body')}</p>;
}

import { EXPORT_STATUS, type ExportStatus } from '@easyesg/contracts';
import { STATUS_MEANING, StatusChip, type StatusMeaning } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { EXPORTS_MESSAGES } from '../shared/exports-messages';

/** What a status means: being made, ready, or failed and still to be put right. */
const MEANING_OF = {
  [EXPORT_STATUS.REQUESTED]: STATUS_MEANING.WAITING,
  [EXPORT_STATUS.COMPLETED]: STATUS_MEANING.DONE,
  [EXPORT_STATUS.FAILED]: STATUS_MEANING.PROBLEM,
} as const satisfies Record<ExportStatus, StatusMeaning>;

/** A status's words, by literal key, so a status the catalogue does not word fails `pnpm typecheck`. */
const WORDS_KEY = {
  [EXPORT_STATUS.REQUESTED]: 'history.status.requested',
  [EXPORT_STATUS.COMPLETED]: 'history.status.completed',
  [EXPORT_STATUS.FAILED]: 'history.status.failed',
} as const satisfies Record<ExportStatus, string>;

/**
 * An export's standing in the history (task 47.3; UX-49) — in flight, ready or failed, a chip whose words are the
 * catalogue's. No directive: drawn inside the history, a client boundary already.
 */
export function ExportStatusChip({ status }: { readonly status: ExportStatus }) {
  const t = useTranslations(EXPORTS_MESSAGES);
  return <StatusChip meaning={MEANING_OF[status]}>{t(WORDS_KEY[status])}</StatusChip>;
}

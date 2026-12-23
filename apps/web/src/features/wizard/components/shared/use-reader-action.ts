import { useTranslations } from 'next-intl';
import type { ReadOnlyCause } from '@/lib/read-only-cause';
import { readerAction } from '../../tools/reader-action';
import { READER_ACTION_MESSAGES } from './wizard-messages';

/**
 * A finding's *what now* for a reader who cannot write, in their words, or `null` where they can (task 272;
 * `readerAction`). Read by the fields region, S-08's panel and S-11's export warning — so in `components/shared/`,
 * beside the namespace.
 */
export function useReaderAction(cause: ReadOnlyCause | null): string | null {
  const t = useTranslations(READER_ACTION_MESSAGES);
  return readerAction({ cause, t });
}

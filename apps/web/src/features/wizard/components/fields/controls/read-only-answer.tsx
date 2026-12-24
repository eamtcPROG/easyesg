import { READ_ONLY_KIND, ReadOnlyValue } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { READ_ONLY_CAUSE, type ReadOnlyCause } from '@/lib/read-only-cause';
import { useReaderCause } from '../../providers/validation-context';
import { FIELD_MESSAGES } from '../shared/step-messages';

/**
 * An answer the reader cannot change here, in the design system's Read-only value (task 290; UX-13): its unit inside
 * the box, and behind a lock that says why wherever the whole report is closed to them.
 *
 * **Two reasons not to be able to change it, and they are drawn apart.** The report is locked, archived or read by
 * somebody who does not write it: a lock, with that reason as its words. The report is open and this one answer is
 * given somewhere else — B1's basis for preparation, B3's emission shown on C3: no lock, since nothing is closed, and
 * the field's own message says where.
 *
 * No directive: drawn by `DisclosureControl`, a client boundary already.
 */
export function ReadOnlyAnswer({
  words,
  unit,
}: {
  /** The answer in the reader's words (`tools/answer-words.ts`), or `''` for none. */
  readonly words: string;
  readonly unit: string | null;
}) {
  const t = useTranslations(FIELD_MESSAGES);
  const cause = useReaderCause();
  const lockLabel = cause === null ? null : LOCK_WORDS[cause](t);

  if (words === '') {
    return (
      <ReadOnlyValue kind={READ_ONLY_KIND.NOT_ANSWERED} lockLabel={lockLabel} unit={unit ?? undefined}>
        {t('unanswered')}
      </ReadOnlyValue>
    );
  }
  return lockLabel === null ? (
    <ReadOnlyValue kind={READ_ONLY_KIND.ELSEWHERE} unit={unit ?? undefined}>
      {words}
    </ReadOnlyValue>
  ) : (
    <ReadOnlyValue kind={READ_ONLY_KIND.LOCKED} lockLabel={lockLabel} unit={unit ?? undefined}>
      {words}
    </ReadOnlyValue>
  );
}

type FieldTranslator = ReturnType<typeof useTranslations<typeof FIELD_MESSAGES>>;

/** Typed by the cause, so one nobody worded is a compile error rather than a lock with no name. */
const LOCK_WORDS: Readonly<Record<ReadOnlyCause, (t: FieldTranslator) => string>> = {
  [READ_ONLY_CAUSE.ARCHIVED]: (t) => t('locked.archived'),
  [READ_ONLY_CAUSE.LOCKED]: (t) => t('locked.locked'),
  [READ_ONLY_CAUSE.VIEWER]: (t) => t('locked.viewer'),
  [READ_ONLY_CAUSE.MONITOR]: (t) => t('locked.monitor'),
};

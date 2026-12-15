import { API_OUTCOME, type HelpArticleField } from '@easyesg/contracts';
import type { ReactNode } from 'react';
import { readFieldStandings } from '@/server/data/help-work';
import type { OpenDraft } from '../../../shared/open-draft';
import { applyFieldOf } from '../../tools/apply-field';
import { ApplyToReport } from './apply-to-report';
import { SaveForLater } from './save-for-later';

/**
 * S-33's card for the reader's work where there is something to ask (tasks 235, 275.3; `architecture.md` §12.5.6's
 * task-235 row (4) and task-275 row (3)) — **the one read of the page that waits on another**: where the article's fields
 * stand can be asked only once the article has named them and the reader's reports the draft. So it is made here, under
 * a boundary of its own, and the article is drawn without it.
 *
 * *Apply this to your report* where the report presents one of the fields, and the save toggle on its own card where it
 * presents none or the read failed — a field is not guessed. The section asks for this only with a draft and an article
 * that names a field.
 */
export async function ReaderWork({
  draft,
  fields,
  lang,
  save,
}: {
  readonly draft: OpenDraft;
  readonly fields: readonly HelpArticleField[];
  /** The article's own language, where it differs from the page's. */
  readonly lang: string | undefined;
  /** The save toggle, whichever card it is drawn on. */
  readonly save: ReactNode;
}) {
  const standings = await readFieldStandings({
    reportId: draft.report.id,
    elements: fields.map((field) => field.key),
  });
  const field =
    standings.status === API_OUTCOME.Ok ? applyFieldOf({ fields, standings: standings.value.items }) : null;

  return field === null ? (
    <SaveForLater save={save} />
  ) : (
    <ApplyToReport draft={draft} field={field} lang={lang} save={save} />
  );
}

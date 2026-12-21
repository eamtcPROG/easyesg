'use client';

import type { SupportAccessRequest } from '@easyesg/contracts';
import { ChevronUp, Eye, Minus } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { RequestDetails } from '../../shared/request-details';
import { SUPPORT_ACCESS_MESSAGES } from '../../shared/support-access-messages';
import styles from '../../styles/support-access.module.css';
import { AnswerControls } from '../controls/answer-controls';

/**
 * One request waiting for an answer (tasks 67.9, 288; UX-124): who is asking, against which ticket and why, **what
 * granting means before the button does** — 60 minutes, read-only, seen by every member, ended by any administrator —
 * the two answers, and when it lapses unanswered.
 *
 * **It folds to its first line and never closes.** A request a reader could dismiss would be one nobody answers; folded,
 * it still says who is asking. Until the reader folds or opens it, the window's width and its place in the stack decide.
 */
export function RequestCard({
  request,
  startsOpen,
}: {
  readonly request: SupportAccessRequest;
  /** How it stands until the reader says otherwise. */
  readonly startsOpen: boolean;
}) {
  const t = useTranslations(SUPPORT_ACCESS_MESSAGES);
  const format = useFormatter();
  const [chosen, setChosen] = useState<boolean | null>(null);
  const id = useId();
  const open = chosen ?? startsOpen;
  const Fold = open ? Minus : ChevronUp;

  return (
    <section className={styles.request} aria-labelledby={`${id}-title`}>
      <div className={styles.requestHead}>
        <Eye aria-hidden="true" className={styles.requestIcon} />
        <h2 className={styles.requestTitle} id={`${id}-title`}>
          {t('awaiting.title', { operator: request.requesterEmail ?? t('unknownOperator') })}
        </h2>
        <button
          type="button"
          className={styles.requestFold}
          aria-label={t('awaiting.details')}
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={() => setChosen(!open)}
        >
          <Fold aria-hidden="true" />
        </button>
      </div>
      <div className={styles.requestBody} id={`${id}-body`} hidden={!open}>
        <RequestDetails
          entries={[
            { term: t('ticket'), value: request.ticketReference },
            { term: t('reason'), value: request.reason },
          ]}
        />
        <p>{t('awaiting.body')}</p>
        <AnswerControls requestId={request.id} />
        <p className={styles.requestLapse}>{t('awaiting.lapses', { time: format.dateTime(request.lapsesAt, 'stamp') })}</p>
      </div>
    </section>
  );
}

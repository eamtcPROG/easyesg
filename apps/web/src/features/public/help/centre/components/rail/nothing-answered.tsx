'use client';

import { API_OUTCOME } from '@easyesg/contracts';
import type { Locale } from '@easyesg/i18n';
import { BUTTON_VARIANT, Button, TextField } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import pageStyles from '../../../shared/help-page.module.css';
import { reportUnansweredAction } from '../../actions/actions';
import { HELP_CENTRE_MESSAGES } from '../shared/help-centre-messages';
import styles from './rail.module.css';

/** The field's own bound — the api's, which refuses more. */
const WORDS_MAX = 200;

/** Where the card stands — one value, so it never holds a thank-you and a failure at once. File-internal. */
const SEND_STATE = { ASKING: 'asking', SENDING: 'sending', SENT: 'sent', FAILED: 'failed' } as const;
type SendState = (typeof SEND_STATE)[keyof typeof SEND_STATE];

/**
 * *Nothing here answered it?* (task 232; artboards 01 and 02; `architecture.md` §12.5.6's task-232 row (3)) — the
 * right-hand column's last card, for both readers. **What the reader types is recorded with nothing naming them**, beside
 * the searches that kept nothing, for an operator to read on A-23; the card says so, and promises nothing the platform
 * does not do — no week, and no word back, since nothing recorded says whom to tell.
 *
 * The field starts from the page's search, where there is one, and *Send* waits for a word. **A sent card thanks the reader and asks nothing more**;
 * words that were not recorded say so and keep the field, since sending again is the reader's to do. A plain field rather
 * than the form binding: one free-text input with no rule but its length, which the field itself bounds.
 */
export function NothingAnswered({ content, words }: { readonly content: Locale; readonly words: string }) {
  const t = useTranslations(`${HELP_CENTRE_MESSAGES}.unanswered`);
  const [state, setState] = useState<SendState>(SEND_STATE.ASKING);
  // The field's own draft, which nothing else moves with — it decides only whether there is anything to send.
  const [draft, setDraft] = useState(words);
  const blank = draft.trim() === '';

  // A form `action`, so a press before hydration submits nothing to the address (task 96).
  const send = async () => {
    if (blank || state === SEND_STATE.SENDING) return;
    setState(SEND_STATE.SENDING);
    const outcome = await answerOrUnreachable(reportUnansweredAction({ words: draft, locale: content }));
    setState(outcome.status === API_OUTCOME.Ok ? SEND_STATE.SENT : SEND_STATE.FAILED);
  };

  return (
    <section aria-labelledby="help-unanswered" className={`${pageStyles.card} ${pageStyles.quiet}`}>
      <div className={pageStyles.cardOnly}>
        <h2 id="help-unanswered" className="t-heading-3">
          {t('title')}
        </h2>
        <p className={`t-caption ${pageStyles.body}`}>{t('body')}</p>
        {state === SEND_STATE.SENT ? null : (
          <form action={send} className={styles.unanswered}>
            <TextField
              name="words"
              label={t('label')}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={WORDS_MAX}
              autoComplete="off"
            />
            <Button
              type="submit"
              variant={BUTTON_VARIANT.SECONDARY}
              disabled={blank}
              busy={state === SEND_STATE.SENDING}
            >
              {t('send')}
            </Button>
          </form>
        )}
        <div role="status">
          {state === SEND_STATE.SENT ? <p className={`t-caption ${pageStyles.body}`}>{t('sent')}</p> : null}
          {state === SEND_STATE.FAILED ? <p className={`t-caption ${pageStyles.body}`}>{t('failed')}</p> : null}
        </div>
      </div>
    </section>
  );
}

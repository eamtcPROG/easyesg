'use client';

import { API_OUTCOME, HELP_VOTE_ANSWER, type HelpArticleVotes, type HelpVoteAnswer } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { answerOrUnreachable } from '@/client/server-answer/answer-or-unreachable';
import { Link } from '@/i18n/navigation';
import { helpOriginQuery } from '@/lib/help-origin';
import { ROUTES } from '@/lib/routes';
import { voteAction } from '../../actions/actions';
import { HELP_ARTICLE_MESSAGES } from '../shared/help-article-messages';
import styles from './vote.module.css';

/** Where the vote stands — one value, so the island never holds a count and a failure at once. File-internal. */
const VOTE_STATE = { ASKING: 'asking', SENDING: 'sending', COUNTED: 'counted', FAILED: 'failed' } as const;

type VoteState =
  | { readonly kind: typeof VOTE_STATE.ASKING }
  | { readonly kind: typeof VOTE_STATE.SENDING; readonly answer: HelpVoteAnswer }
  | { readonly kind: typeof VOTE_STATE.COUNTED; readonly answer: HelpVoteAnswer; readonly votes: HelpArticleVotes }
  | { readonly kind: typeof VOTE_STATE.FAILED };

/**
 * S-33's *Did this answer your question?* at the article card's foot (task 231; `architecture.md` §12.5.6's task-231 row
 * (4), artboard 03). **A press locks both buttons at once**, before the api has answered, and a counted vote keeps them
 * locked, so one press is one vote; **nothing is kept in the browser**, so a reload asks again (the task-227 row (8)).
 *
 * The month's line is the page's read until a vote is counted, then the vote's own answer — which holds the reader's
 * vote — and is drawn only where the api serves the counts, from the twentieth vote. A *no* offers *Write to support*;
 * a vote that failed to count says so and gives the buttons back, since a press that counted nothing is the reader's to
 * repeat. What follows a press is announced (`role="status"`), the buttons having left the focus order.
 */
export function ArticleVote({
  articleKey,
  votes,
  origin,
}: {
  readonly articleKey: string;
  /** Where the help was opened from, which *Write to support* carries on (task 236). */
  readonly origin: string | null;
  /** The month's counts as the page read them, or `null` where they could not be read — the question stands either way. */
  readonly votes: HelpArticleVotes | null;
}) {
  const t = useTranslations(`${HELP_ARTICLE_MESSAGES}.vote`);
  const [state, setState] = useState<VoteState>({ kind: VOTE_STATE.ASKING });

  const locked = state.kind === VOTE_STATE.SENDING || state.kind === VOTE_STATE.COUNTED;
  const shown = state.kind === VOTE_STATE.COUNTED ? state.votes : votes;

  const press = async (answer: HelpVoteAnswer) => {
    if (locked) return;
    setState({ kind: VOTE_STATE.SENDING, answer });
    const outcome = await answerOrUnreachable(voteAction({ articleKey, answer }));
    setState(
      outcome.status === API_OUTCOME.Ok
        ? { kind: VOTE_STATE.COUNTED, answer, votes: outcome.value }
        : { kind: VOTE_STATE.FAILED },
    );
  };

  const choice = (answer: HelpVoteAnswer, label: string) => (
    <Button
      variant={BUTTON_VARIANT.SECONDARY}
      className={styles.answer}
      disabled={locked && !(state.kind === VOTE_STATE.SENDING && state.answer === answer)}
      busy={state.kind === VOTE_STATE.SENDING && state.answer === answer}
      aria-pressed={state.kind === VOTE_STATE.COUNTED ? state.answer === answer : undefined}
      onClick={() => void press(answer)}
    >
      {label}
    </Button>
  );

  return (
    <section aria-labelledby="article-vote" className={styles.vote}>
      <div className={styles.ask}>
        <div className={styles.question}>
          <h2 id="article-vote" className={styles.title}>
            {t('question')}
          </h2>
          {shown === null || shown.yes === null || shown.votes === null ? null : (
            <p className={styles.count}>{t('count', { yes: shown.yes, votes: shown.votes })}</p>
          )}
        </div>
        <div role="group" aria-labelledby="article-vote" className={styles.answers}>
          {choice(HELP_VOTE_ANSWER.YES, t('yes'))}
          {choice(HELP_VOTE_ANSWER.NO, t('no'))}
        </div>
      </div>
      <div role="status" className={styles.outcome}>
        {state.kind === VOTE_STATE.COUNTED && state.answer === HELP_VOTE_ANSWER.YES ? <p>{t('thanks')}</p> : null}
        {state.kind === VOTE_STATE.COUNTED && state.answer === HELP_VOTE_ANSWER.NO ? (
          <>
            <p>{t('sorry')}</p>
            <div>
              <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
                <Link href={{ pathname: ROUTES.HELP_CONTACT, query: helpOriginQuery(origin) }}>{t('write')}</Link>
              </Button>
            </div>
          </>
        ) : null}
        {state.kind === VOTE_STATE.FAILED ? <p>{t('failed')}</p> : null}
      </div>
    </section>
  );
}

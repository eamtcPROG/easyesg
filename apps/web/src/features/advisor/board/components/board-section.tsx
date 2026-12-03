import { Callout, CALLOUT_INTENT } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { BOARD_GATED, readBoard } from '@/server/data/advisor-workspace';
import { isFirm, readActiveMembership } from '@/server/data/memberships';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { readBoardView } from '../tools/board';
import { BoardList } from './board-list';
import { BOARD_MESSAGES } from './board-messages';
import styles from './board.module.css';

/**
 * S-42's one region (task 118.3; UC-206, FR-200; `design_spec.md` S-42): the read, the heading and which of §8.1's arms
 * applies. **The firm Administrator's alone** (182/144), told apart from a company's administrator by the membership as
 * S-40 is. **The entitlement gate** (FR-202) is drawn in the api's three parts until the billing screens give it UX-50's
 * block — unreachable today, the shipped port never denying (task 54.2).
 *
 * **The reads run together** (`async-parallel`); the api reads each client in its own scoped query (D-15), so a client
 * that fails arrives named among the rest rather than failing the screen.
 */
export async function BoardSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, membership, t] = await Promise.all([
    searchParams,
    readBoard(),
    readActiveMembership(),
    getTranslations(BOARD_MESSAGES),
  ]);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    const arm = isFirm(membership) ? 'permission' : 'notFirm';
    body = (
      <Callout intent={CALLOUT_INTENT.WARNING} title={t(`error.${arm}.title`)} action={null}>
        {t(`error.${arm}.body`)}
      </Callout>
    );
  } else if (read.status === BOARD_GATED) {
    body = (
      <Callout
        intent={CALLOUT_INTENT.WARNING}
        title={read.problem.title ?? t('error.permission.title')}
        // The api's detail says what the plan lacks and what to do about it.
        action={null}
      >
        {read.problem.detail ?? t('error.permission.body')}
      </Callout>
    );
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = (
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('error.unreachable.title')} action={null}>
        {t('error.unreachable.body')}
      </Callout>
    );
  } else {
    body = <BoardList clients={read.clients} view={readBoardView(query)} />;
  }

  return (
    <div className={styles.screen}>
      <hgroup>
        <h1 className={`t-heading-1 ${styles.title}`}>{t('title')}</h1>
        <p className={`t-body ${styles.lede}`}>{t('lede')}</p>
      </hgroup>
      {body}
    </div>
  );
}

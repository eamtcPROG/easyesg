import type { ReactNode } from 'react';
import { isFirm } from '@/lib/membership';
import { BOARD_GATED, readBoard } from '@/server/data/advisor-workspace';
import { readActiveMembership } from '@/server/data/memberships';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { readBoardView } from '../../tools/board';
import { BoardHeading } from '../heading/board-heading';
import { BoardList } from '../list/board-list';
import styles from '../shared/board.module.css';
import { BoardNotEntitled } from '../states/board-not-entitled';
import { BoardNotFirm } from '../states/board-not-firm';
import { BoardNotPermitted } from '../states/board-not-permitted';
import { BoardUnreachable } from '../states/board-unreachable';

/**
 * S-42's one region (task 118.3; UC-206, FR-200; `design_spec.md` S-42): the reads, and which of §8.1's arms applies.
 * **The firm Administrator's alone** (182/144), told apart from a company's administrator by the membership as S-40 is.
 *
 * **The reads run together** (`async-parallel`); the api reads each client in its own scoped query (D-15), so a client
 * that fails arrives named among the rest rather than failing the screen.
 */
export async function BoardSection({
  searchParams,
}: {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, read, membership] = await Promise.all([searchParams, readBoard(), readActiveMembership()]);

  let body: ReactNode;
  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    body = isFirm(membership) ? <BoardNotPermitted /> : <BoardNotFirm />;
  } else if (read.status === BOARD_GATED) {
    body = <BoardNotEntitled problem={read.problem} />;
  } else if (read.status === TENANT_READ.UNREACHABLE) {
    body = <BoardUnreachable />;
  } else {
    body = <BoardList clients={read.clients} view={readBoardView(query)} />;
  }

  return (
    <div className={styles.screen}>
      <BoardHeading />
      {body}
    </div>
  );
}

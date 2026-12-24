'use client';

import { NOTICE_REGION } from '../../../tools/access-state';
import { AccessNotice } from '../../shared/access-notice';
import { usePeople } from '../../shared/people-context';
import styles from '../../styles/access.module.css';
import { AccessList } from '../list/access-list';
import { AccessConfirmation } from '../regions/access-confirmation';

/**
 * *People*'s Index body — what the last action did, the list with its toolbar and foot (§4.6), and the confirmation a
 * row's action asks for.
 *
 * **The server does the work; this changes the address.** Filtering, sorting and paging all happen
 * in the read model on the server, from `searchParams`; every control here writes the URL and lets
 * the page re-render. That is UX-4 taken literally — a filtered list can be linked, bookmarked and
 * reloaded — and it is why this island holds no copy of the rows and no derived state to keep in
 * step with them.
 *
 * The file is a composition and nothing else. Each region owns one question and reads what it needs
 * from `useAccess()` and `usePeople()`; the alternative, which this replaced, was one component holding every piece of
 * state and threading callbacks down through a table's column definitions into its cells.
 */
export function AccessBoard() {
  const { navigating } = usePeople();

  return (
    <div className={styles.board} aria-busy={navigating}>
      <AccessNotice region={NOTICE_REGION.LIST} />
      <AccessList />
      <AccessConfirmation />
    </div>
  );
}

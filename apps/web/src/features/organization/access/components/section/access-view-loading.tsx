import { ListCard, ListCardMessage, Spinner } from '@easyesg/ui';
import type { ReactNode } from 'react';

/**
 * One of S-16's views while its list is read (§8.1, UX-90): the card the table will stand in, saying which list is on
 * its way. The title and the tabs are the layout's and are already drawn, so nothing above it moves.
 *
 * It also appears on every filter and sort, because those are navigations — which is why the words name the list rather
 * than the page. A spinner labelled "loading" while a table the reader can already see is being refiltered would say
 * less than nothing.
 */
export function AccessViewLoading({ children }: { readonly children: ReactNode }) {
  return (
    <ListCard>
      <ListCardMessage>
        <p className="t-body" role="status">
          <Spinner /> {children}
        </p>
      </ListCardMessage>
    </ListCard>
  );
}

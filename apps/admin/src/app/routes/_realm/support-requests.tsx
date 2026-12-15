/**
 * A-22 — Support requests · PA · UC-182 · Index (task 239)
 *
 * The requests readers sent to support, newest first, narrowed to one status and paged in the URL (`?status`, `?page`,
 * `?onpage`), each marked *answered*, *closed* or open again here — at once on the sender's S-34 and on A-08's log
 * (`architecture.md` §12.5.6's task-239 row (5)); and beside them, at `?view=data`, what was done for each data-subject
 * request (FR-207), recorded from a request's row and kept six years (the task-196 row). The screen is `features/platform/support-requests/`; this route reads
 * the address and hands it over.
 *
 * **The realm guard admits any operator; the api decides who reads and marks** — `support_requests.manage`, the support
 * role's, and `data_subject_requests.manage` for the second list, the same role's. An operator without one sees that
 * list's permission state, drawn from the api's 403.
 */
import { createFileRoute } from '@tanstack/react-router';
import { openingRead } from '~/app/opening/opening-read';
import { SupportRequests } from '~/features/platform/support-requests/components/section/support-requests';
import { dataSubjectRequestsQuery } from '~/features/platform/support-requests/queries/data-subject-requests';
import { supportRequestsQuery } from '~/features/platform/support-requests/queries/support-requests';
import {
  SUPPORT_VIEW,
  readSupportRequestsSearch,
  supportRequestsViewOf,
} from '~/features/platform/support-requests/tools/support-requests-search';
import { ScreenWords } from '~/i18n/screen-words';
import dataRequests from '~/messages/ro/data-requests.json';
import supportRequests from '~/messages/ro/support-requests.json';
import { useSearchChange } from '~/shared/search-change';

export const Route = createFileRoute('/_realm/support-requests')({
  validateSearch: readSupportRequestsSearch,
  staticData: {
    reads: ({ search: raw }) => {
      const search = readSupportRequestsSearch(raw);
      const view = supportRequestsViewOf(search);
      // The list the address shows, and not the other (A-22's shell).
      return search.view === SUPPORT_VIEW.DATA
        ? [openingRead(dataSubjectRequestsQuery(view))]
        : [openingRead(supportRequestsQuery(view))];
    },
  },
  component: SupportRequestsRoute,
});

const WORDS = { dataRequests, supportRequests };

function SupportRequestsRoute() {
  const search = Route.useSearch();
  const onSearchChange = useSearchChange(Route.useNavigate());
  return (
    <ScreenWords platform={WORDS}>
      <SupportRequests search={search} onSearchChange={onSearchChange} />
    </ScreenWords>
  );
}

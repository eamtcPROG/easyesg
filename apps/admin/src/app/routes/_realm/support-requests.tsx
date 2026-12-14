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
import { SupportRequests } from '~/features/platform/support-requests/components/section/support-requests';
import { readSupportRequestsSearch } from '~/features/platform/support-requests/tools/support-requests-search';

export const Route = createFileRoute('/_realm/support-requests')({
  validateSearch: readSupportRequestsSearch,
  component: SupportRequestsRoute,
});

function SupportRequestsRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <SupportRequests search={search} onSearchChange={(next) => void navigate({ search: next, resetScroll: false })} />
  );
}

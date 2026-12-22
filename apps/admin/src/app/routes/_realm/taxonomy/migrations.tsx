/**
 * A-04 — Migration runs · PA · UC-78, UC-79 · Batch
 *
 * **Not a screen of its own**: the runs are A-04's third view (task 294; `design_spec.md` §4.7), and a run's progress,
 * result and revert its own page (`runs/$runId.tsx`, task 67.7). The scaffold's address leads to the view, so nothing
 * that ever pointed at it is a dead link.
 */
import { createFileRoute, redirect } from '@tanstack/react-router';
import { TAXONOMY_VIEW } from '~/features/platform/taxonomy/tools/taxonomy-search';

export const Route = createFileRoute('/_realm/taxonomy/migrations')({
  beforeLoad: () => {
    throw redirect({ to: '/taxonomy', search: { view: TAXONOMY_VIEW.RUNS } });
  },
});

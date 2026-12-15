/**
 * A-04's migration run — progress, result, one step back (task 67.7; UC-78; UX-123). Addressable by the run's id, so the
 * page a start lands on is the page an operator returns to.
 */
import { createFileRoute } from '@tanstack/react-router';
import { openingRead } from '~/app/opening/opening-read';
import { RunScreen } from '~/features/platform/taxonomy/components/run/screen/run-screen';
import { migrationRunQuery } from '~/features/platform/taxonomy/queries/migration-runs';
import { ScreenWords } from '~/i18n/screen-words';
import taxonomy from '~/messages/ro/taxonomy.json';

export const Route = createFileRoute('/_realm/taxonomy/runs/$runId')({
  staticData: { reads: ({ params }) => [openingRead(migrationRunQuery({ runId: params.runId, presses: [] }))] },
  component: MigrationRunRoute,
});

const WORDS = { taxonomy };

function MigrationRunRoute() {
  const { runId } = Route.useParams();
  return (
    <ScreenWords platform={WORDS}>
      <div className="p-[var(--space-6)]">
        <RunScreen runId={runId} />
      </div>
    </ScreenWords>
  );
}

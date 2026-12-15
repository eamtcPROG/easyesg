import { notFound } from 'next/navigation';
import { MIGRATION_READ, readReportMigration } from '@/server/data/report-migration';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { MigrationBar } from '../bar/migration-bar';
import { MigrationFrame } from '../frame/migration-frame';
import { MigrationReview } from '../review/migration-review';
import { MigrationNotPermitted } from '../states/migration-not-permitted';
import { MigrationNothingToDecide } from '../states/migration-nothing-to-decide';
import { MigrationUnreachable } from '../states/migration-unreachable';

/**
 * S-49's one region (task 67.20): the read, and which of §8.1's arms applies. **The section reads; the parts render** —
 * the review takes the report and its review as they were read. An unknown report, or another organization's, is the 404
 * screen (`TENANT_READ.NOT_FOUND`).
 */
export async function MigrationSection({ reportId }: { readonly reportId: string }) {
  const read = await readReportMigration(reportId);

  if (read.status === TENANT_READ.NOT_FOUND) notFound();
  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    return <MigrationNotPermitted />;
  }
  if (read.status === TENANT_READ.UNREACHABLE) return <MigrationUnreachable />;

  return (
    <MigrationFrame bar={<MigrationBar report={read.report} />}>
      {read.status === MIGRATION_READ.NOTHING_TO_DECIDE ? (
        <MigrationNothingToDecide reportId={read.report.id} />
      ) : (
        <MigrationReview report={read.report} review={read.review} />
      )}
    </MigrationFrame>
  );
}

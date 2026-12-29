import { NewReportSection } from '@/features/reports/creation/components/section/new-report-section';
import { REPORT_CREATION_MESSAGES } from '@/features/reports/creation/components/shared/report-creation-messages';
import { activateRequestLocale, localizedPageTitle, type LocaleParams } from '@/i18n/page';

/**
 * S-39 · Report creation · OA, RC · UC-18, UC-56, UC-192 (task 32.3; the year opened with its report since task 312)
 *
 * **The company and the year ride the address**, so a half-made choice is something the reader can reload, share or
 * come back to (UX-4), and S-05's rows can lead here with both already made.
 *
 * **Carry-forward is not here**: *"what to bring over from VSME 2024"*, on the first artboard, is per-field in the
 * wizard (§6.6, UX-32) and has no field on `POST /reports`.
 *
 * **This file is a shell** (task 134, `shell-composes-only`): it pins the locale and hands the address on unawaited —
 * `NewReportSection` parses it, reads, and chooses the arm.
 */
type Props = {
  params: LocaleParams;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const generateMetadata = localizedPageTitle(REPORT_CREATION_MESSAGES);

export default async function NewReportPage({ params, searchParams }: Props) {
  await activateRequestLocale(params);
  return <NewReportSection searchParams={searchParams} />;
}

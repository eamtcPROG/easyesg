import type { DisclosureModuleSummary, Report } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, WizardBar } from '@easyesg/ui';
import { getFormatter, getTranslations } from 'next-intl/server';
import { ROUTES, reportExportRoute, reportPreviewRoute } from '@/lib/routes';
import { mayAdminister } from '@/lib/membership';
import { readActiveMembership } from '@/server/data/memberships';
import { READ_ONLY_CAUSE, type ReadOnlyCause } from '@/lib/read-only-cause';
import { comprehensiveWithAnswers } from '../../tools/module-state';
import { reportIdentity } from '../../tools/report-identity';
import { SCOPE_CHANGE, scopeChangeOffered } from '../../tools/scope-change';
import { initialSavedAt } from '../../tools/saved-at';
import { WIZARD_MESSAGES } from '../shared/wizard-messages';
import { ExitLink } from './exit-link';
import { ReportMenu } from './report-menu';
import { ReportOverflow } from './report-overflow';
import { SaveState } from './save-state';

/**
 * S-07's bar — `EasyESG Reporting Screens.dc.html`'s, in the workspace tier's place (task 179.1; `design_spec.md`
 * S-07's amendment of 30 Sep 2026).
 *
 * **What is open, from the report the step was read with**: *VSME 2025 — Basic Module* from its year and scope, then
 * the company, the period and its standing — the company although the artboard omits it, since the band names the
 * organization and an organization holds several companies. **The standing is S-06's word**, read from that list's
 * own keys, so one state has one name across the two screens.
 *
 * **The period is two legal dates formatted as a range**, through `calendarDay` and the `calendar` format — a UTC pair
 * — so *31 December* is never printed as the 30th in a zone west of UTC, and the shared year is said once.
 *
 * **The save state is absent where nothing can be saved** (a read-only report, UX-13), as it was in the heading.
 */
export async function ReportBar({
  report,
  modules,
  readOnly,
}: {
  readonly report: Report;
  readonly modules: readonly DisclosureModuleSummary[];
  readonly readOnly: ReadOnlyCause | null;
}) {
  const [t, tReports, format, membership] = await Promise.all([
    getTranslations(WIZARD_MESSAGES),
    getTranslations('organization.reports'),
    getFormatter(),
    // React-`cache()`d and already read by the global tier, so this costs no round trip.
    readActiveMembership(),
  ]);
  const { title, meta } = reportIdentity({ report, t, tReports, format });
  // S-10 renders the report as its document, which the api does not open to a monitor's officer (task 248.2): they read
  // the steps and download the files the company exported.
  const reviewable = readOnly !== READ_ONLY_CAUSE.MONITOR;
  const lowerable =
    scopeChangeOffered({ scope: report.scope, writable: readOnly === null }) === SCOPE_CHANGE.LOWER;
  // UC-213's deletion is the administrator's alone (task 192); UC-192's lowering is any writer's on a report carrying
  // the Comprehensive Module (task 78.3). A reader offered neither is drawn no ⋯ at `medium`, which would hold nothing.
  const offersMenu = mayAdminister(membership) || lowerable;
  // What lowering's dialogue names — the list here is the scope's, which on a report carrying the module is every one.
  const held = lowerable ? comprehensiveWithAnswers(modules) : NOTHING_HELD;

  return (
    <WizardBar
      back={{ href: ROUTES.REPORTS, label: t('exit') }}
      linkComponent={ExitLink}
      title={title}
      meta={meta}
      saveState={readOnly === null ? <SaveState initialSavedAt={initialSavedAt(modules)} /> : null}
      actions={
        <>
          {/* S-11 (task 47.3) and S-10 (task 43.2), each left by the exit's own rule: an answer not yet sent is in no
              file and no preview until it is. */}
          <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
            <ExitLink href={reportExportRoute({ reportId: report.id })}>{t('bar.export')}</ExitLink>
          </Button>
          {reviewable ? (
            <Button asChild variant={BUTTON_VARIANT.PRIMARY}>
              <ExitLink href={reportPreviewRoute({ reportId: report.id })}>{t('bar.review')}</ExitLink>
            </Button>
          ) : null}
          {offersMenu ? (
            <ReportMenu report={report} membership={membership} lowerable={lowerable} held={held} />
          ) : null}
        </>
      }
      overflow={
        <ReportOverflow
          report={report}
          reviewable={reviewable}
          membership={membership}
          lowerable={lowerable}
          held={held}
        />
      }
    />
  );
}

/** No Comprehensive module named — module-level, so a report not offered the lowering hands down one stable array. */
const NOTHING_HELD: readonly string[] = [];

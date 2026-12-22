import { WizardShell } from '@easyesg/ui';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { getPathname } from '@/i18n/navigation';
import { CALCULATOR_LINE_PARAM, CALCULATOR_SITE_PARAM, periodRoute, reportCalculatorRoute } from '@/lib/routes';
import { readCalculator } from '@/server/data/calculator';
import { readValidation } from '@/server/data/validation';
import { readActiveMembership } from '@/server/data/memberships';
import { TENANT_READ } from '@/server/data/tenant-read';
import { readSession } from '@/server/session/session';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { AutosaveBanner } from '@/features/wizard/components/banner/autosave-banner';
import { ReadOnlyBanner } from '@/features/wizard/components/banner/read-only-banner';
import { ReportBar } from '@/features/wizard/components/bar/report-bar';
import { AutosaveProvider } from '@/features/wizard/components/providers/autosave-context';
import { StepNavigationProvider } from '@/features/wizard/components/providers/step-navigation-context';
import { StepBody } from '@/features/wizard/components/section/step-body';
import { ModuleRail } from '@/features/wizard/components/rail/module-rail';
import { ModuleSwitcher } from '@/features/wizard/components/rail/module-switcher';
import { WizardReauthentication } from '@/features/wizard/components/session/wizard-reauthentication';
import { WIZARD_MESSAGES } from '@/features/wizard/components/shared/wizard-messages';
import { comprehensiveAddedAt, moduleChecksOf, modulesInScope } from '@/features/wizard/tools/module-state';
import { SCOPE_CHANGE, scopeChangeOffered } from '@/features/wizard/tools/scope-change';
import { moduleLabel } from '@/features/wizard/tools/module-words';
import { placeOf } from '@/features/wizard/tools/step-place';
import { CALCULATOR_MODULE } from '../../tools/calculator-module';
import { openLine } from '../../tools/open-line';
import { shownSite } from '../../tools/shown-site';
import { CalculatorBoard } from '../board/calculator-board';
import { CALCULATOR_MESSAGES } from '../shared/calculator-messages';
import { CalculatorNotPermitted } from '../states/calculator-not-permitted';
import { CalculatorUnreachable } from '../states/calculator-unreachable';
import { NoFactorSet } from '../states/no-factor-set';
import { NoSites } from '../states/no-sites';
import styles from '../styles/calculator.module.css';
import { CalculatorSummary } from '../summary/calculator-summary';
import { CalculatorCrumb } from './calculator-crumb';
import { CalculatorFoot } from './calculator-foot';
import { WorkspaceFooter } from '@/shared/workspace-footer';

/**
 * S-09's one region: the reads, which of §8.1's arms applies, and the wizard shell around the calculator (task 39.1;
 * UC-32; `design_spec.md` S-09).
 *
 * **A composition of S-07, not a screen of its own** (§4.6, OQ-7): the same bar, the same rail with B3 marked, the same
 * autosave provider and indicator and banner, the same re-authentication over the work — so a line entered here is in
 * the one queue the wizard's fields use (§12.5.6's task-39 row (2)), the bar's indicator counts it, and an organization
 * switch or a sign-out sends it first. The heading says where the reader is — *B3 › Carbon calculator* — and both ways
 * back lead to B3, never to the top of the report (§4.7).
 *
 * **Three arms before the board** (§8.1): no factor set serves the period, so nothing can be written — the lines
 * already entered are still shown, read-only, because UX-41 keeps them on screen as the record they are; no site in
 * B1, which FR-33 makes a precondition; and the board itself, whose empty state is its own.
 */
export async function CalculatorStep({
  reportId,
  searchParams,
}: {
  readonly reportId: string;
  /**
   * The route's query, unawaited (`shell-composes-only`): `?site=`, the site the address shows, and `?line=`, the line
   * whose derivation is open (task 39.2).
   */
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [t, tWizard, read, session, membership, locale, validation, query] = await Promise.all([
    getTranslations(CALCULATOR_MESSAGES),
    getTranslations(WIZARD_MESSAGES),
    readCalculator(reportId),
    readSession(),
    readActiveMembership(),
    getLocale(),
    // The module list reads what the last validation run found, as S-07's does (task 42.2) — one list, one reading.
    readValidation(reportId),
    searchParams,
  ]);
  const site = query[CALCULATOR_SITE_PARAM];
  const line = query[CALCULATOR_LINE_PARAM];

  if (read.status === TENANT_READ.FORBIDDEN) {
    await redirectToChoiceIfOwed();
    return <CalculatorNotPermitted />;
  }
  if (read.status === TENANT_READ.NOT_FOUND) notFound();
  if (read.status === TENANT_READ.UNREACHABLE || session === null) return <CalculatorUnreachable />;

  const modules = modulesInScope({ modules: read.modules, scope: read.report.scope });
  // A report whose taxonomy carries no B3 has no calculator to open — the 404 a stale link to one deserves.
  if (!modules.some((summary) => summary.module === CALCULATOR_MODULE)) notFound();

  const place = placeOf({ modules, current: CALCULATOR_MODULE });
  const { calculator } = read;
  // Nothing can be written without a set to check a line against (the writes refuse), so the lines are a record then.
  const readOnly = read.readOnly !== null || calculator.factorSet === null;
  // Whether the reader may write at all — the heading's and the no-sites state's words (10 Dec 2026). `readOnly` above
  // also holds back a writer while no factor set is in force, whom those still address as one; the board's empty state
  // follows `readOnly`, since that writer cannot enter a bill either until a set is.
  const reading = read.readOnly !== null;
  const checks = moduleChecksOf(validation);
  // Drawn twice as two elements, never one element in two slots — S-07's reason (`wizard-step.tsx`, task 42.2).
  // The list's offer of the Comprehensive Module, and once added when it was (tasks 78.3, 79.1), as the wizard's step
  // draws them.
  const offersComprehensive =
    scopeChangeOffered({ scope: read.report.scope, writable: read.readOnly === null }) === SCOPE_CHANGE.RAISE;
  const addedAt = comprehensiveAddedAt({ addedAt: read.report.comprehensiveAddedAt, modules });
  const rail = () => (
    <ModuleRail
      reportId={reportId}
      modules={modules}
      checks={checks}
      current={CALCULATOR_MODULE}
      offersComprehensive={offersComprehensive}
      comprehensiveAddedAt={addedAt}
    />
  );
  const b3 = moduleLabel(tWizard, CALCULATOR_MODULE);

  return (
    <AutosaveProvider reportId={reportId} accountId={session.account.id}>
      <StepNavigationProvider>
        <WizardShell
          bar={<ReportBar report={read.report} modules={modules} readOnly={read.readOnly} />}
          modulesLabel={tWizard('rail.label')}
          modules={rail()}
          compactModules={
            <ModuleSwitcher
              reportId={reportId}
              modules={modules}
              checks={checks}
              current={CALCULATOR_MODULE}
              position={place.position}
            >
              {rail()}
            </ModuleSwitcher>
          }
          position={<CalculatorCrumb reportId={reportId} module={b3} />}
          title={t(reading ? 'reading.heading' : 'heading')}
          summary={t(reading ? 'reading.lede' : 'lede')}
          // Cards of four cells, where a module's questions keep the reading measure (task 291).
          wide
          foot={<CalculatorFoot reportId={reportId} module={b3} />}
          footer={<WorkspaceFooter />}
        >
          <StepBody>
            {read.readOnly === null ? null : (
              <ReadOnlyBanner
                cause={read.readOnly}
                periodHref={periodRoute({
                  entityId: read.report.subject.reportingEntityId,
                  periodId: read.report.reportingPeriodId,
                })}
              />
            )}
            {calculator.factorSet === null ? <NoFactorSet /> : null}
            <AutosaveBanner />
            {calculator.sites.length === 0 ? (
              <NoSites reportId={reportId} readOnly={reading} />
            ) : (
              <div className={styles.page}>
                {/* *What goes back to B3* first, over the lines it adds up (task 291). */}
                <CalculatorSummary reportId={reportId} initial={calculator} readOnly={readOnly} />
                <CalculatorBoard
                  reportId={reportId}
                  initial={calculator}
                  shownSite={shownSite({ param: site, sites: calculator.sites })}
                  openLine={openLine(line)}
                  readOnly={readOnly}
                />
              </div>
            )}
          </StepBody>
        </WizardShell>
      </StepNavigationProvider>
      <WizardReauthentication
        module={CALCULATOR_MODULE}
        account={{ id: session.account.id, email: session.account.email, remembered: session.remembered }}
        organizationId={membership?.organizationId ?? null}
        returnTo={getPathname({ href: reportCalculatorRoute({ reportId }), locale })}
      />
    </AutosaveProvider>
  );
}

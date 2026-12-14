import { CALLOUT_INTENT, Callout, WizardShell } from '@easyesg/ui';
import { Suspense } from 'react';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { getPathname } from '@/i18n/navigation';
import { mayWrite } from '@/lib/membership';
import { readActiveMembership } from '@/server/data/memberships';
import { READ_ONLY_CAUSE } from '@/lib/read-only-cause';
import { WIZARD_READ, readWizardStep } from '@/server/data/wizard';
import { readCalcFigures } from '@/server/data/calculator';
import { TENANT_READ } from '@/server/data/tenant-read';
import { redirectToChoiceIfOwed } from '@/shared/organization-choice-gate';
import { readSession } from '@/server/session/session';
import { periodRoute, reportStepRoute } from '@/lib/routes';
import { priorValuesOf } from '../../tools/comparatives';
import { servedAnswers, servedInputAnswers } from '../../tools/answers-held';
import { AutosaveBanner } from '../banner/autosave-banner';
import { MonitoringBanner } from '../banner/monitoring-banner';
import { ReadOnlyBanner } from '../banner/read-only-banner';
import { FieldFocus } from '../fields/focus/field-focus';
import { StepFields } from '../fields/section/step-fields';
import { AutosaveProvider } from '../providers/autosave-context';
import { StepFiguresProvider } from '../providers/step-figures-context';
import { StepNavigationProvider } from '../providers/step-navigation-context';
import { ValidationProvider } from '../providers/validation-context';
import { StepBody } from './step-body';
import { ValidationSection } from '../panel/section/validation-section';
import { WizardReauthentication } from '../session/wizard-reauthentication';
import {
  checkOf,
  comprehensiveAddedAt,
  comprehensiveOpening,
  moduleChecksOf,
  modulesInScope,
  moduleStateOf,
} from '../../tools/module-state';
import { placeOf } from '../../tools/step-place';
import { SCOPE_CHANGE, scopeChangeOffered } from '../../tools/scope-change';
import { addedOpening, moduleLabel, moduleStatus, moduleSummary, stepStatusNote } from '../../tools/module-words';
import { StepFoot } from '../foot/step-foot';
import { ReportBar } from '../bar/report-bar';
import { ModuleRail } from '../rail/module-rail';
import { ModuleSwitcher } from '../rail/module-switcher';
import { WIZARD_MESSAGES } from '../shared/wizard-messages';
import { CalculatorEntry } from '@/features/calculator/components/entry/calculator-entry';
import { CALCULATOR_MODULE } from '@/features/calculator/tools/calculator-module';
import { HistoryScope } from '@/features/history/components/provider/history-scope';
import { WorkspaceFooter } from '@/shared/workspace-footer';

/**
 * S-07's one region: the reads, which of §8.1's arms applies, and the shell over the step (cut out
 * of the route by task 134's parent-close review; the route pins the locale and renders this).
 *
 * **The shell is rendered by the step, not by the layout**, and that is a Next.js fact rather than a
 * preference: a layout at `[reportId]` cannot see the `[module]` segment, so a rail rendered there
 * could not mark which step is current — and `aria-current="step"` is the whole of how a
 * screen-reader user knows where they are in an ordered progression (NFR-75).
 *
 * **The provider wraps the shell, not the fields.** The indicator and the exit are in the bar (task 179.1), the
 * banner above the fields — regions of one state, and a provider around any one of them would invite the rest to keep
 * state of their own.
 *
 * A module the pinned taxonomy does not carry is not a step: 404 rather than an empty shell, so a
 * stale deep link says so instead of rendering a wizard with nothing in it — and since task 179.3 neither is a module
 * the report's scope does not ask, a C module on a Basic report.
 *
 * **Since task 92 it also reads what re-authentication needs, from the session the page was rendered
 * under**: the account the queue belongs to, S-01's keep-me-signed-in choice, the organization to restore
 * on the new session (`readActiveMembership` is the global tier's `cache()`d read, so no second call), and
 * this step's own address in its locale for *sign out and finish later*. The dialogue opens only when the
 * session is gone, which is exactly when none of these could be read any more.
 */
export async function WizardStep({
  reportId,
  module,
}: {
  readonly reportId: string;
  readonly module: string;
}) {
  const [t, format, read, session, membership, locale, calculatorFigures] =
    await Promise.all([
      getTranslations(WIZARD_MESSAGES),
      getFormatter(),
      readWizardStep({ reportId, module }),
      readSession(),
      readActiveMembership(),
      getLocale(),
      // B3's two scopes are the fields a calculator run writes (task 39.3), read beside the step rather than after it.
      module === CALCULATOR_MODULE ? readCalcFigures(reportId) : Promise.resolve(null),
    ]);

  if (read.status === TENANT_READ.FORBIDDEN) {
    // A choice not made is S-37's to answer, and this arm renders on every navigation (the gate says why).
    await redirectToChoiceIfOwed();
    return (
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('forbidden.title')} action={null}>
        {t('forbidden.body')}
      </Callout>
    );
  }
  // A module the pinned taxonomy does not carry — the api's 404 since task 183 — is the same screen as one outside the
  // report's scope, below.
  if (read.status === WIZARD_READ.MODULE_NOT_FOUND || read.status === TENANT_READ.NOT_FOUND) notFound();
  if (read.status === TENANT_READ.UNREACHABLE || session === null) {
    return (
      <Callout intent={CALLOUT_INTENT.ERROR} title={t('unreachable.title')} action={null}>
        {t('unreachable.body')}
      </Callout>
    );
  }
  // **The modules the report's scope asks, and nothing else** (task 179.3; FR-177, UX-9): a Basic report's list stops
  // at B11, and a C module's address on one is a module this report does not carry — the same 404 as one the pinned
  // taxonomy does not. Every part below reads this one list.
  const modules = modulesInScope({ modules: read.modules, scope: read.report.scope });
  const summary = modules.find((m) => m.module === module);
  if (summary === undefined) notFound();

  // What the last run found, and the rules the browser evaluates the step against live (task 42.1) — carried by the step
  // read since task 244, the rules `null` where none can be read: validation is an aid, never a precondition.
  const { validation, rules: inlineRules } = read;
  // What the last validation run found per module (task 42.2) — the list, the stepper and the heading read it alike.
  const checks = moduleChecksOf(validation);
  // The heading's state is the list's own (task 179.3): one `moduleStateOf`, so the step and its row cannot disagree.
  const state = moduleStateOf({ summary, checks });
  const checked = checkOf({ module, checks });
  // Where the step stands, computed once for the heading, the stepper and the foot (`section-compute-once`).
  const place = placeOf({ modules, current: module });
  const readOnly = read.readOnly !== null;
  // The change of scope this reader is offered, if any (task 78.3): adding C1 – C9 from the list, removing them from the bar.
  const scopeChange = scopeChangeOffered({ scope: read.report.scope, writable: !readOnly });
  // When the Comprehensive Module was added, said while it holds no answer (task 79.1): on its group's head in the list,
  // and as C1's opening in place of its summary — *20 · S-07*.
  const addedAt = comprehensiveAddedAt({ addedAt: read.report.comprehensiveAddedAt, modules });
  // Last year's comparable answers, indexed by the queue's key — read beside each field, and by the interpreter for the
  // year-over-year rule (FR-46).
  const prior = priorValuesOf(read.prior);
  // One list, drawn twice: docked at `wide`, and in the drawer below it (task 179.1) — **as two elements, never one
  // element in two slots** (task 42.2). The list is an async Server Component, so the payload carries it as a row of its
  // own; one element placed twice makes the shell's row refer to itself through that row, and once the list shares any
  // object with the rest of the step — the step mark's icon, drawn in the heading and on the list's row — the browser's
  // Flight client waits on a cycle it never resolves. The navigation to the step never commits, with no error.
  const rail = () => (
    <ModuleRail
      reportId={reportId}
      modules={modules}
      checks={checks}
      current={module}
      offersComprehensive={scopeChange === SCOPE_CHANGE.RAISE}
      comprehensiveAddedAt={addedAt}
    />
  );

  return (
    <AutosaveProvider reportId={reportId} accountId={session.account.id}>
      <StepNavigationProvider>
        <ValidationProvider
          // The fields' answers and the derivation inputs' (task 254), which a rule now names as it names a field.
          served={[...servedAnswers({ fields: read.step.fields, readOnly }), ...servedInputAnswers(read.step.derivationInputs)]}
          rules={inlineRules}
          validation={validation}
          prior={[...prior.values()]}
          readOnly={read.readOnly}
        >
          <WizardShell
            bar={<ReportBar report={read.report} modules={modules} readOnly={read.readOnly} />}
            modulesLabel={t('rail.label')}
            modules={rail()}
            compactModules={
              <ModuleSwitcher
                reportId={reportId}
                modules={modules}
                checks={checks}
                current={module}
                position={place.position}
              >
                {rail()}
              </ModuleSwitcher>
            }
            title={moduleLabel(t, module)}
            position={t('step.position', { position: place.position, total: place.total })}
            summary={
              addedAt !== null && module === comprehensiveOpening(modules)
                ? addedOpening(t, format, addedAt)
                : moduleSummary(t, module)
            }
            status={{
              state,
              words: moduleStatus(t, { state, checked }),
              note: stepStatusNote(t, { state, checked }),
            }}
            foot={<StepFoot reportId={reportId} place={place} />}
            footer={<WorkspaceFooter />}
            // S-08, beside the step at `wide` and a count raising it as a sheet below (task 42.2). The run control is an
            // editor's and the OA's (182/22) — on a locked period too, which is validated like any other (182/21).
            panel={
              <ValidationSection
                reportId={reportId}
                entityId={read.report.subject.reportingEntityId}
                module={module}
                moduleOrder={modules.map((summary) => summary.module)}
                mayRun={mayWrite(membership)}
              />
            }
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
              <AutosaveBanner />
              {/* The organizations following this report, which read it as it is filled in (task 247.2; FR-222) — said to
                  the client's own members, never to a monitor's officer reading it, whom the api does not tell. */}
              {read.readOnly === READ_ONLY_CAUSE.MONITOR ? null : (
                <Suspense fallback={null}>
                  <MonitoringBanner reportId={reportId} />
                </Suspense>
              )}
              {/* B3's figures are the carbon calculator's to work out from the bills (task 39.2; S-09's entry point). */}
              {module === CALCULATOR_MODULE ? <CalculatorEntry reportId={reportId} readOnly={readOnly} /> : null}
              {/* Each field's change history (S-12; task 84), opened from its footer by a member who may read the trail. */}
              <HistoryScope>
                <StepFiguresProvider reportId={reportId} precision={read.step.precision} calculator={calculatorFigures}>
                  <StepFields
                    fields={read.step.fields}
                    axes={read.step.axes}
                    targets={read.step.targets}
                    derivationInputs={read.step.derivationInputs}
                    priorValues={prior}
                    readOnly={readOnly}
                    scope={{ accountId: session.account.id, reportId }}
                  />
                </StepFiguresProvider>
              </HistoryScope>
              {/* A finding's address lands focus in its field — opened, shared or followed from S-08 (task 42.3). */}
              <FieldFocus />
            </StepBody>
          </WizardShell>
        </ValidationProvider>
      </StepNavigationProvider>
      <WizardReauthentication
        module={module}
        account={{ id: session.account.id, email: session.account.email, remembered: session.remembered }}
        organizationId={membership?.organizationId ?? null}
        returnTo={getPathname({ href: reportStepRoute({ reportId, module }), locale })}
      />
    </AutosaveProvider>
  );
}

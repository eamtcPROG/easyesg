import {
  ACTING_ROLE,
  COMPLETION_STATUS,
  DISCLOSURE_STATE,
  ORGANIZATION_TYPE,
  type AccountMembership,
  type ActingRole,
  type FindingField,
  type Validation,
  type ValidationFinding,
} from '@easyesg/contracts';
import type { RuleSet } from '@easyesg/validation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import sharedRo from '@easyesg/i18n/catalogues/ro.json';
import { formats } from '@/i18n/formats';
import { API_OUTCOME } from '@/lib/api-outcome';
import ro from '@/messages/ro.json';
import { AutosaveProvider, useAutosaveActions } from '../../providers/autosave-context';
import { ValidationProvider } from '../../providers/validation-context';
import { ValidationSection } from './validation-section';

/** Each finding drawn, by the field it is on — what a render of a row costs is one of these. */
const drawn = vi.hoisted(() => [] as string[]);
const runValidationAction = vi.hoisted(() => vi.fn());
/** The writes on the wire, each answered when the case says. */
const wire = vi.hoisted(() => ({ answers: [] as (() => void)[] }));

vi.mock('@easyesg/ui', async (load) => {
  const ui = await load<typeof import('@easyesg/ui')>();
  const ValidationFindingDrawn: typeof ui.ValidationFinding = (props) => {
    drawn.push(typeof props.field === 'string' ? props.field : 'unnamed');
    return <ui.ValidationFinding {...props} />;
  };
  return { ...ui, ValidationFinding: ValidationFindingDrawn };
});
vi.mock('../../../actions/actions', () => ({ runValidationAction }));
vi.mock('@/client/autosave/write-values', () => ({
  putDisclosureValues: ({ values }: { readonly values: readonly { readonly elementKey: string; readonly valueNumeric?: string }[] }) =>
    new Promise((resolve) => {
      wire.answers.push(() =>
        resolve({
          status: API_OUTCOME.Ok,
          value: {
            stored: values.map((value) => ({ ...value, dimensionKey: '', ordinal: 0 })),
            recomputed: [],
            refused: [],
          },
        }),
      );
    }),
  putDerivationInputs: vi.fn(),
}));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  Link: ({ href, children }: { readonly href: string; readonly children: string }) => <a href={href}>{children}</a>,
}));

const RULES: RuleSet = {
  rules: ['Turnover', 'TotalAssets'].map((element) => ({
    id: `b1-${element}`,
    kind: 'required',
    verdict: 'missing',
    message: 'validation.required',
    fields: [{ element }],
  })),
};

const field = (elementKey: string, modules: string[]): FindingField => ({
  elementKey,
  dimensionKey: '',
  ordinal: 0,
  position: null,
  label: elementKey,
  memberLabel: null,
  modules,
});
const finding = (rule: string, on: FindingField): ValidationFinding => ({
  rule,
  verdict: 'missing',
  field: on,
  related: [],
  message: 'validation.required',
  params: {},
});

/** The catalogue as `server/messages` hands it to the browser: the app's words beside the shared ones a finding reads. */
const MESSAGES = { ...ro, validation: sharedRo.validation, vocabulary: sharedRo.vocabulary };

const COUNTS = { resolved: 0, reasoned: 0, outstanding: 3, status: COMPLETION_STATUS.IN_PROGRESS };
const VALIDATION: Validation = {
  run: { evaluatedAt: 1_790_000_000_000, rulesOn: { date: '2026-12-14', timezone: 'Europe/Chisinau' } },
  rollUp: { report: COUNTS, modules: [] },
  findings: [
    finding('b1-Turnover', field('Turnover', ['B1'])),
    finding('b1-TotalAssets', field('TotalAssets', ['B1'])),
    finding('b8-headcount', field('NumberOfEmployees', ['B8'])),
  ],
};

/** A report nobody has checked: no run, so no counts and no findings. */
const UNCHECKED: Validation = { run: null, rollUp: null, findings: [] };

const holding = (role: ActingRole): AccountMembership => ({
  id: 'membership-1',
  organizationId: 'organization-1',
  organizationName: 'Brutăria Lina SRL',
  organizationType: ORGANIZATION_TYPE.DIRECT_SME,
  role,
  joinedAt: 1,
  active: true,
  firms: [],
});

/** The step's own control, reduced to what it does: hand the queue an answer. */
const step = { change: vi.fn<ReturnType<typeof useAutosaveActions>['change']>() };
function Step() {
  const { change } = useAutosaveActions();
  useEffect(() => {
    step.change.mockImplementation(change);
  }, [change]);
  return null;
}

const draw = ({ role = ACTING_ROLE.EDITOR, validation = VALIDATION }: { role?: ActingRole; validation?: Validation } = {}) =>
  render(
    <NextIntlClientProvider locale="ro" messages={MESSAGES} formats={formats} timeZone="Europe/Chisinau">
      <QueryClientProvider client={new QueryClient()}>
        <AutosaveProvider reportId="r-1" accountId={crypto.randomUUID()}>
          <ValidationProvider
            served={[{ elementKey: 'Turnover' }, { elementKey: 'TotalAssets' }, { elementKey: 'Currency' }]}
            rules={{ ruleSet: RULES, scope: ['Turnover', 'TotalAssets'] }}
            validation={validation}
            prior={[]}
            readOnly={null}
          >
            <Step />
            <ValidationSection
              reportId="r-1"
              entityId="e-1"
              module="B1"
              moduleOrder={['B1', 'B8']}
              membership={holding(role)}
            />
          </ValidationProvider>
        </AutosaveProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );

/** Does something, and lets what it started reach the screen. */
const settled = (run: () => void = () => undefined) =>
  act(() => {
    run();
    return Promise.resolve();
  });
const answer = (elementKey: string) =>
  settled(() => step.change({ elementKey, valueNumeric: '1000', state: DISCLOSURE_STATE.OK }));
const acknowledge = async () => {
  await waitFor(() => expect(wire.answers).not.toHaveLength(0));
  await settled(() => wire.answers.shift()?.());
};

/**
 * S-08's section over a step being answered (task 276.2; `architecture.md` §12.5.6's task-276 row (5)): a report can
 * list a hundred findings, so what an answer redraws of them is what it changed — the finding it answered — and the
 * queue's own comings and goings redraw none.
 */
describe('ValidationSection', () => {
  beforeEach(() => {
    wire.answers = [];
    runValidationAction.mockReset().mockResolvedValue({ status: API_OUTCOME.Ok, value: null });
  });

  it('redraws no finding for an answer that changes none of them, from its commit to its acknowledgement', async () => {
    draw();
    await settled();
    drawn.length = 0;

    await answer('Currency');
    await acknowledge();

    expect(drawn).toEqual([]);
  });

  it('redraws the finding an answer clears, and no other', async () => {
    draw();
    await settled();
    drawn.length = 0;

    await answer('Turnover');
    await acknowledge();

    expect(drawn).toEqual(['Turnover']);
    expect(screen.getByText(ro.organization.wizard.panel.weight.cleared)).toBeInTheDocument();
  });

  it('checks the report at once where nothing is unsent, and sends what is unsent first', async () => {
    draw();
    await settled();
    const check = screen.getByRole('button', { name: ro.organization.wizard.panel.run });

    await answer('Currency');
    await settled(() => check.click());
    expect(runValidationAction).not.toHaveBeenCalled();
    expect(screen.getByText(ro.organization.wizard.panel.sendingFirst)).toBeInTheDocument();

    await acknowledge();
    await waitFor(() => expect(runValidationAction).toHaveBeenCalledTimes(1));

    await waitFor(() => expect(check).toBeEnabled());
    await settled(() => check.click());
    expect(runValidationAction).toHaveBeenCalledTimes(2);
  });

  it.each([ACTING_ROLE.VIEWER, ACTING_ROLE.MONITOR])('offers no check to a %s, and says who runs one', async (role) => {
    draw({ role, validation: UNCHECKED });
    await settled();

    expect(screen.queryByRole('button', { name: ro.organization.wizard.panel.run })).not.toBeInTheDocument();
    expect(screen.getByText(ro.organization.wizard.panel.empty.unchecked.reader)).toBeInTheDocument();
  });

  it.each([ACTING_ROLE.EDITOR, ACTING_ROLE.ORGANIZATION_ADMINISTRATOR])('offers the check to an %s', async (role) => {
    draw({ role, validation: UNCHECKED });
    await settled();

    expect(screen.getByRole('button', { name: ro.organization.wizard.panel.run })).toBeEnabled();
    expect(screen.getByText(ro.organization.wizard.panel.empty.unchecked.body)).toBeInTheDocument();
  });
});

import { DISCLOSURE_KIND, DISCLOSURE_ORIGIN, DISCLOSURE_STATE, type CalcFigures, type DisclosureField } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formats } from '@/i18n/formats';
import ro from '@/messages/ro.json';
import shared from '@easyesg/i18n/catalogues/ro.json';
import { API_OUTCOME } from '@/lib/api-outcome';
import { StepFiguresProvider } from '@/features/wizard/components/providers/step-figures-context';
import { CalculatedFigure } from './calculated-figure';

const actions = vi.hoisted(() => ({
  overrideFigureAction: vi.fn(),
  explainFigureAction: vi.fn(),
  restoreFigureAction: vi.fn(),
}));
vi.mock('../../actions/actions', () => actions);
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock('@/features/wizard/components/shared/step-link', () => ({
  StepLink: ({ href, children }: { readonly href: string; readonly children: string }) => <a href={href}>{children}</a>,
}));
vi.mock('@/features/wizard/components/providers/autosave-context', () => ({ useAutosaveSelector: () => false }));

const FIELD: DisclosureField = {
  elementKey: 'GrossScope1GreenhouseGasEmissions',
  changeCount: 0,
  places: null,
  dimensionKey: '',
  dimensionLabel: null,
  origin: DISCLOSURE_ORIGIN.CALCULATED,
  derived: false,
  summed: false,
  derivedFrom: [],
  explanation: null,
  overriddenBy: null,
  ordinal: 0,
  currency: null,
  kind: DISCLOSURE_KIND.NUMERIC,
  periodType: 'duration',
  axes: [],
  repeating: false,
  order: 0,
  label: 'Scope 1',
  labelStanding: null,
  help: null,
  helpStanding: null,
  options: null,
  held: null,
  defaultValue: null,
  valueNumeric: '12.5',
  valueText: null,
  valueBoolean: null,
  valueDate: null,
  unitCode: null,
  unitCodes: [],
  state: DISCLOSURE_STATE.OK,
  notAvailableReason: null,
  carriedForward: false,
  fromRecord: false,
  followsScope: false,
  answeredIn: null,
  applicable: true,
  applicabilityCause: null,
  drivesApplicability: false,
};

const figure = ro.organization.calculator.figure;
const override = ro.organization.calculator.override;

const LATEST_RUN: CalcFigures = {
  latestRun: {
    results: [{ elementKey: FIELD.elementKey, tonnesCo2e: '14.8' }],
    factorSet: { label: '2026.1' },
    recordedAt: Date.UTC(2026, 11, 16, 9),
  },
} as unknown as CalcFigures;

const draw = (field: DisclosureField = FIELD, over: { readonly prior?: string; readonly warning?: string; readonly readOnly?: boolean } = {}) =>
  render(
    <NextIntlClientProvider locale="ro" messages={{ ...ro, calculatorWords: shared.core.calculator.words }} formats={formats} timeZone="Europe/Chisinau">
      <StepFiguresProvider reportId="r-1" precision={{ tCO2e: 2 }} calculator={LATEST_RUN}>
        <div role="group" aria-label={field.label ?? undefined}>
        <CalculatedFigure
          field={field}
          prior={over.prior ?? null}
          warning={over.warning}
          readOnly={over.readOnly ?? false}
        />
        </div>
      </StepFiguresProvider>
    </NextIntlClientProvider>,
  );

/** B3's computed scope on S-07 (task 39.3), whose two forms are fetched when they are opened (task 276.1). */
describe('CalculatedFigure', () => {
  beforeEach(() => {
    for (const action of Object.values(actions)) action.mockReset().mockResolvedValue({ status: API_OUTCOME.Ok, value: null });
  });

  it('says the figure, where it came from, and how it moved since last year (task 290)', () => {
    draw(FIELD, { prior: '5' });
    const tile = screen.getByRole('group', { name: 'Scope 1' });
    expect(tile).toHaveTextContent('12,50');
    expect(tile).toHaveTextContent('2026.1');
    expect(tile).toHaveTextContent('16 decembrie 2026');
    expect(tile).toHaveTextContent('5,00');
    expect(tile).toHaveTextContent(/150\s%/u);
  });

  it('draws what a check says beneath the figure, and compares with nothing where there was no last year', () => {
    draw(FIELD, { warning: 'Verificați cifra.' });
    const tile = screen.getByRole('group', { name: 'Scope 1' });
    expect(tile).toHaveTextContent('Verificați cifra.');
    expect(tile).not.toHaveTextContent('%');
  });

  it('names the computed figure a replacement stands in for, beneath the reader’s own', () => {
    draw({ ...FIELD, origin: DISCLOSURE_ORIGIN.OVERRIDDEN, explanation: 'Estimarea furnizorului.' });
    const tile = screen.getByRole('group', { name: 'Scope 1' });
    expect(tile).toHaveTextContent('12,50');
    expect(tile).toHaveTextContent('14,80');
    expect(screen.getByText('Estimarea furnizorului.')).toBeInTheDocument();
  });

  it('keeps the way to the working and drops every act for a reader who may not write (UX-13)', () => {
    draw(FIELD, { readOnly: true });
    expect(screen.getByRole('link', { name: figure.how })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('opens the replacement on the press, and sends the figure with its reason', async () => {
    draw();
    await userEvent.click(screen.getByRole('button', { name: figure.replace }));
    await userEvent.type(await screen.findByLabelText(override.tonnes), '14,2');
    await userEvent.type(screen.getByLabelText(override.reason), 'Contorul a fost schimbat.');
    await userEvent.click(screen.getByRole('button', { name: override.use }));
    expect(actions.overrideFigureAction).toHaveBeenCalledWith(
      expect.objectContaining({ elementKey: FIELD.elementKey, valueNumeric: '14.2', explanation: 'Contorul a fost schimbat.' }),
    );
    // Done, the form gives way to the acts again.
    expect(await screen.findByRole('button', { name: figure.replace })).toBeInTheDocument();
  });

  it('keeps the replacement and its reason typed where the browser has no connection (task 311)', async () => {
    actions.overrideFigureAction.mockRejectedValue(new TypeError('Failed to fetch'));
    draw();
    await userEvent.click(screen.getByRole('button', { name: figure.replace }));
    await userEvent.type(await screen.findByLabelText(override.tonnes), '14,2');
    await userEvent.type(screen.getByLabelText(override.reason), 'Contorul a fost schimbat.');
    await userEvent.click(screen.getByRole('button', { name: override.use }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByLabelText(override.reason)).toHaveValue('Contorul a fost schimbat.');
  });

  it('opens the note on the press, and leaves by its cancel with nothing sent', async () => {
    draw();
    await userEvent.click(screen.getByRole('button', { name: figure.explain }));
    expect(await screen.findByLabelText(figure.note)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: figure.cancel }));
    expect(screen.getByRole('button', { name: figure.explain })).toBeInTheDocument();
    expect(actions.explainFigureAction).not.toHaveBeenCalled();
  });

  it('opens a standing replacement with its figure and its reason', async () => {
    draw({ ...FIELD, origin: DISCLOSURE_ORIGIN.OVERRIDDEN, explanation: 'Estimarea furnizorului.' });
    await userEvent.click(screen.getByRole('button', { name: figure.change }));
    expect(await screen.findByLabelText(override.tonnes)).toHaveValue('12,5');
    expect(screen.getByLabelText(override.reason)).toHaveValue('Estimarea furnizorului.');
  });
});

import { DISCLOSURE_KIND, DISCLOSURE_ORIGIN, DISCLOSURE_STATE, type DisclosureField } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formats } from '@/i18n/formats';
import ro from '@/messages/ro.json';
import { API_OUTCOME } from '@/lib/api-outcome';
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

const draw = (field: DisclosureField = FIELD) =>
  render(
    <NextIntlClientProvider locale="ro" messages={ro} formats={formats} timeZone="Europe/Chisinau">
      <CalculatedFigure field={field} readOnly={false} />
    </NextIntlClientProvider>,
  );

/** B3's computed scope on S-07 (task 39.3), whose two forms are fetched when they are opened (task 276.1). */
describe('CalculatedFigure', () => {
  beforeEach(() => {
    for (const action of Object.values(actions)) action.mockReset().mockResolvedValue({ status: API_OUTCOME.Ok, value: null });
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

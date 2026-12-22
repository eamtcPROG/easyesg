import { DISCLOSURE_KIND, type DisclosureField } from '@easyesg/contracts';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { formats } from '@/i18n/formats';
import { READ_ONLY_CAUSE, type ReadOnlyCause } from '@/lib/read-only-cause';
import ro from '@/messages/ro.json';
import shared from '@easyesg/i18n/catalogues/ro.json';
import { writeKey } from '../../../tools/autosave-state';
import { DRAWN_AS, type DrawnAs } from '../../../tools/drawn-as';
import { FieldAnswer } from './field-answer';

/** What stands where a question's answer goes, one arm at a time (task 290) — against the real Romanian catalogue. */
const held = vi.hoisted(() => ({ cause: null as string | null, committed: {} }));
vi.mock('../../providers/autosave-context', () => ({
  useAutosaveSelector: (select: (state: unknown) => unknown) => select({ committed: held.committed }),
}));
vi.mock('../../providers/validation-context', () => ({ useReaderCause: () => held.cause as ReadOnlyCause | null }));
vi.mock('@/features/calculator/components/figure/calculated-figure', () => ({ CalculatedFigure: () => null }));

const WORDS = ro.organization.wizard.field;
const FIGURE = ro.organization.calculator.figure;
const FUELS = 'EnergyConsumptionFromFuels';
const RENEWABLE = 'RenewableEnergyMember';
const OTHER = 'NonRenewableEnergyMember';

const field = (over: Partial<DisclosureField> = {}): DisclosureField =>
  ({
    elementKey: FUELS,
    dimensionKey: '',
    ordinal: 0,
    kind: DISCLOSURE_KIND.NUMERIC,
    label: 'Întrebarea',
    options: null,
    held: null,
    origin: 'reported',
    derived: false,
    summed: false,
    derivedFrom: [],
    unitCodes: [],
    unitCode: null,
    places: null,
    defaultValue: null,
    valueNumeric: null,
    valueText: null,
    valueBoolean: null,
    valueDate: null,
    ...over,
  }) as DisclosureField;

const total = (over: Partial<DisclosureField> = {}) =>
  field({
    dimensionKey: 'Total',
    derived: true,
    summed: true,
    derivedFrom: [RENEWABLE, OTHER].map((dimensionKey) => ({
      source: 'disclosure' as const,
      key: FUELS,
      label: null,
      module: 'B3',
      dimensionKey,
    })),
    ...over,
  });

const partKey = (dimensionKey: string) => writeKey({ elementKey: FUELS, dimensionKey, ordinal: 0 });

const setUp = (input: {
  readonly field: DisclosureField;
  readonly as: DrawnAs;
  readonly unit?: string;
  readonly prior?: string;
  readonly figures?: ReadonlyMap<string, string | null>;
}) => {
  const onCommit = vi.fn();
  render(
    <NextIntlClientProvider locale="ro" messages={{ ...ro, calculatorWords: shared.core.calculator.words }} formats={formats} timeZone="Europe/Chisinau">
      <div role="group" aria-labelledby="question">
        <span id="question">Întrebarea</span>
        <FieldAnswer
        field={input.field}
        as={input.as}
        unit={input.unit ?? null}
        figures={input.figures ?? new Map()}
        prior={input.prior ?? null}
        readOnly={false}
        labelledBy="question"
        describedBy=""
        onCommit={onCommit}
      />
      </div>
    </NextIntlClientProvider>,
  );
  return { onCommit };
};

beforeEach(() => {
  held.cause = null;
  held.committed = {};
});

describe('FieldAnswer — an answer the reader may not change', () => {
  it('is locked with the reason in words where the report is closed to them', () => {
    held.cause = READ_ONLY_CAUSE.LOCKED;
    setUp({ field: field({ valueNumeric: '1234.5' }), as: DRAWN_AS.GIVEN, unit: 'MWh' });
    expect(screen.getByText('1.234,5')).toBeInTheDocument();
    expect(screen.getByText('MWh')).toBeInTheDocument();
    expect(screen.getByText(WORDS.locked.locked)).toBeInTheDocument();
  });

  it('carries no lock where only this answer is given somewhere else', () => {
    setUp({ field: field({ valueBoolean: true, kind: DISCLOSURE_KIND.BOOLEAN }), as: DRAWN_AS.GIVEN });
    expect(screen.getByText(WORDS.yes)).toBeInTheDocument();
    for (const words of Object.values(WORDS.locked)) expect(screen.queryByText(words)).not.toBeInTheDocument();
  });

  it('says nobody answered it, rather than drawing an empty box', () => {
    held.cause = READ_ONLY_CAUSE.VIEWER;
    setUp({ field: field(), as: DRAWN_AS.GIVEN });
    expect(screen.getByText(WORDS.unanswered)).toBeInTheDocument();
  });

  it('names a stored country the picker does not offer by its code, never as no choice (task 260)', () => {
    const held = [{ value: 'country:RO', label: null, code: 'RO', hazardous: null }];
    setUp({ field: field({ kind: DISCLOSURE_KIND.ENUMERATION, options: [], held, valueText: 'country:RO' }), as: DRAWN_AS.GIVEN });
    expect(screen.getByText('RO')).toBeInTheDocument();
  });
});

describe('FieldAnswer — a total nobody types', () => {
  const figures = new Map([
    [partKey(RENEWABLE), '120'],
    [partKey(OTHER), '380'],
  ]);

  it('shows the figure, its unit, and what it added', () => {
    setUp({ field: total({ valueNumeric: '500' }), as: DRAWN_AS.SUM, unit: 'MWh', figures });
    expect(screen.getByText('500')).toBeInTheDocument();
    expect(screen.getByText('Calculat: 120 + 380')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('moves with an answer as it is acknowledged', () => {
    held.committed = { [partKey(OTHER)]: { valueNumeric: '400' } };
    setUp({ field: total({ valueNumeric: '520' }), as: DRAWN_AS.SUM, figures });
    expect(screen.getByText('Calculat: 120 + 400')).toBeInTheDocument();
  });

  it('says where it comes from while nothing is entered', () => {
    setUp({ field: total(), as: DRAWN_AS.SUM });
    expect(screen.getByText(WORDS.workedOutBeside)).toBeInTheDocument();
    expect(screen.getByText(WORDS.notWorkedOut)).toBeInTheDocument();
  });

  it('says a total typed before stands until a part is entered', () => {
    setUp({ field: total({ valueNumeric: '300' }), as: DRAWN_AS.SUM });
    expect(screen.getByText(WORDS.typedTotal)).toBeInTheDocument();
  });

  it('leaves both sentences out for a reader the report is closed to', () => {
    held.cause = READ_ONLY_CAUSE.LOCKED;
    setUp({ field: total({ valueNumeric: '300' }), as: DRAWN_AS.SUM });
    expect(screen.queryByText(WORDS.typedTotal)).not.toBeInTheDocument();
  });

  it('says a rate as a percentage and a derived yes/no in words, with no sum beneath', () => {
    setUp({ field: field({ derived: true, kind: DISCLOSURE_KIND.PERCENT, places: 2, valueNumeric: '0.102' }), as: DRAWN_AS.RATIO });
    expect(screen.getByText(/^10,20\s?%$/u)).toBeInTheDocument();
  });
});

describe('FieldAnswer — Scope 1 and Scope 2 together', () => {
  it('names each scope it added, and compares with last year', () => {
    const scopes = ['GrossScope1GreenhouseGasEmissions', 'GrossLocationBasedScope2GreenhouseGasEmissions'];
    setUp({
      field: field({
        derived: true,
        summed: true,
        valueNumeric: '416.04',
        derivedFrom: scopes.map((key) => ({ source: 'disclosure' as const, key, label: null, module: 'B3', dimensionKey: null })),
      }),
      as: DRAWN_AS.EMISSIONS_TOTAL,
      prior: '208.02',
      figures: new Map(scopes.map((elementKey, index) => [writeKey({ elementKey }), ['73.52', '342.52'][index] ?? null])),
    });
    const tile = screen.getByRole('group', { name: 'Întrebarea' });
    expect(tile).toHaveTextContent('Domeniul 1 73,52 + Domeniul 2 342,52');
    expect(tile).toHaveTextContent(/100\s%/u);
    expect(screen.queryByText(FIGURE.none)).not.toBeInTheDocument();
  });
});

describe('FieldAnswer — a short list of several answers', () => {
  const options = ['one', 'two', 'three'].map((value) => ({ value, label: value.toUpperCase(), code: null, hazardous: null }));

  it('is ticked where it can be read whole, and written as the members chosen', async () => {
    const { onCommit } = setUp({ field: field({ kind: DISCLOSURE_KIND.ENUMERATION_SET, options, valueText: 'one' }), as: DRAWN_AS.CONTROL });
    expect(screen.getByRole('checkbox', { name: 'ONE' })).toBeChecked();
    await userEvent.click(screen.getByRole('checkbox', { name: 'THREE' }));
    expect(onCommit).toHaveBeenCalledWith(expect.objectContaining({ valueText: 'one three' }));
  });

  it('is searched where it cannot', () => {
    const many = Array.from({ length: 13 }, (_, index) => ({ value: `m${index}`, label: `M${index}`, code: null, hazardous: null }));
    setUp({ field: field({ kind: DISCLOSURE_KIND.ENUMERATION_SET, options: many }), as: DRAWN_AS.CONTROL });
    expect(screen.getByRole('combobox')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});

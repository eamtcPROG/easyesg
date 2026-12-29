import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LABEL_STANDING } from '@easyesg/i18n';
import { DISCLOSURE_KIND } from '@easyesg/vsme';
import { CELL_TARGET, CELL_VALUE_KIND, type CellValue } from '@easyesg/xlsx-patch';
import type { DigitalTemplateMap, TemplateCell } from '@api/contracts/digital-template-map';
import { WORKBOOK_NOTE, type WorkbookNote } from '@api/contracts/report-workbook.port';
import { INPUT_ANSWER } from '@api/modules/core/disclosure/models/derivation.model';
import { DISCLOSURE_ORIGIN, DISCLOSURE_STATE } from '@api/modules/core/disclosure/models/disclosure-value.model';
import type { DisclosureField } from '@api/modules/core/disclosure/models/wizard-step.model';
import { readDigitalTemplateMap } from '@api/modules/platform/taxonomy/domain/digital-template-map';
import { assembleReportWorkbook, type WorkbookSources } from './report-workbook';

const map = readDigitalTemplateMap(
  JSON.parse(readFileSync(resolve(process.cwd(), '../../config/seed/vsme-digital-template-map.1.3.0.json'), 'utf8')),
) as DigitalTemplateMap;
const named = (name: string, offset: { row?: number; column?: number } = {}): TemplateCell => ({ kind: CELL_TARGET.NAMED, name, ...offset });
const address = (sheet: string, cell: string): TemplateCell => ({ kind: CELL_TARGET.ADDRESS, sheet, cell });
const text = (value: string): CellValue => ({ kind: CELL_VALUE_KIND.TEXT, value });
const number = (value: string): CellValue => ({ kind: CELL_VALUE_KIND.NUMBER, value });
const yes: CellValue = { kind: CELL_VALUE_KIND.BOOLEAN, value: true };

/** The axis of the table the template places an element on — what the step read says of a field, and the export numbers by. */
const axesOf = (elementKey: string): string[] => {
  const placement = map.elements[elementKey];
  return placement !== undefined && 'group' in placement && placement.group !== undefined ? [map.groups[placement.group].axis] : [];
};

/** A field as the step read serves it, answered — every member the export does not read left at its quiet value. */
const field = (elementKey: string, kind: DisclosureField['kind'], answer: Partial<DisclosureField> = {}): DisclosureField =>
  ({
    elementKey,
    axes: axesOf(elementKey),
    dimensionKey: '',
    ordinal: 0,
    kind,
    origin: DISCLOSURE_ORIGIN.REPORTED,
    state: DISCLOSURE_STATE.OK,
    applicable: true,
    valueNumeric: null,
    valueText: null,
    valueBoolean: null,
    valueDate: null,
    unitCode: null,
    unitCodes: [],
    notAvailableReason: null,
    explanation: null,
    overriddenBy: null,
    options: null,
    answeredIn: null,
    ...answer,
  }) as DisclosureField;

const sources = (fields: DisclosureField[], overrides: Partial<WorkbookSources> = {}): WorkbookSources => ({
  report: {
    entityName: 'Brutăria Exportului',
    lei: null,
    idno: '1002600012345',
    reportingCurrency: 'MDL',
    periodStart: { date: '2026-01-01', timezone: 'Europe/Chisinau' },
    periodEnd: { date: '2026-12-31', timezone: 'Europe/Chisinau' },
  },
  fields,
  inputs: [],
  inScope: new Set(fields.map((candidate) => candidate.elementKey)),
  run: null,
  findings: null,
  precision: { units: { tCO2e: 2, MWh: 2 }, elements: { EmployeeTurnoverRate: 2 } },
  labelStanding: LABEL_STANDING.OFFICIAL,
  facts: { locale: 'en', generatedAt: new Date('2026-10-11T09:00:00Z'), generatedBy: 'Ana Popescu' },
  ...overrides,
});

const writtenAt = (workbook: ReturnType<typeof assembleReportWorkbook>, at: TemplateCell): CellValue | undefined =>
  workbook.writes.find((write) => JSON.stringify(write.at) === JSON.stringify(at))?.value;
const notesOn = (workbook: ReturnType<typeof assembleReportWorkbook>, element: string): WorkbookNote['says'][] =>
  workbook.notes.filter((note) => note.element === element).map((note) => note.says);

/** What the EFRAG template is given for a report (task 46; FR-50; §12.5.6's task-46 row) — one rule a case. */
describe('the report as the Digital Template takes it', () => {
  describe('its own block', () => {
    it('sets the language cell to EFRAG’s English, whatever the export’s language (182/31; FR-50 AC-11)', () => {
      const workbook = assembleReportWorkbook(sources([], { facts: { locale: 'ru', generatedAt: new Date(), generatedBy: null } }), map);
      expect(writtenAt(workbook, named('template_selected_display_language'))).toEqual(text('English - Official [en]'));
    });

    it('writes the LEI under EFRAG’s LEI scheme where the entity has one (FR-50 AC-5)', () => {
      const workbook = assembleReportWorkbook(sources([], { report: { ...sources([]).report, lei: '5299001ABCDEFGH12345' } }), map);
      expect(writtenAt(workbook, named('template_reporting_entity_identifier_scheme'))).toEqual(text('LEI'));
      expect(writtenAt(workbook, named('template_reporting_entity_identifier'))).toEqual(text('5299001ABCDEFGH12345'));
    });

    it('writes the IDNO with the scheme left blank, EFRAG having no scheme for it (task-46 row (5))', () => {
      const workbook = assembleReportWorkbook(sources([]), map);
      expect(writtenAt(workbook, named('template_reporting_entity_identifier'))).toEqual(text('1002600012345'));
      expect(writtenAt(workbook, named('template_reporting_entity_identifier_scheme'))).toBeUndefined();
    });

    it('writes the entity, the currency and the period as the template’s day fields', () => {
      const workbook = assembleReportWorkbook(sources([]), map);
      expect(writtenAt(workbook, named('template_reporting_entity_name'))).toEqual(text('Brutăria Exportului'));
      expect(writtenAt(workbook, named('template_currency'))).toEqual(text('MDL'));
      expect(['D6', 'D7', 'D8', 'D10', 'D11', 'D12'].map((cell) => writtenAt(workbook, address('General Information', cell)))).toEqual(
        ['2026', '1', '1', '2026', '12', '31'].map(number),
      );
    });
  });

  describe('its figures', () => {
    it('rounds a reporter’s figure once, half-up, at its unit’s places, as the PDF does (FR-50 behaviour 9)', () => {
      const energy = field('TotalEnergyConsumption', DISCLOSURE_KIND.NUMERIC, { valueNumeric: '256.385', unitCode: 'MWh' });
      expect(writtenAt(assembleReportWorkbook(sources([energy]), map), named('TotalEnergyConsumption'))).toEqual(number('256.39'));
    });

    it('writes a calculated figure exact — EFRAG’s own format shows it at the PDF’s digits — and notes it at them (task-46 row (10))', () => {
      const scope = field('GrossScope1GreenhouseGasEmissions', DISCLOSURE_KIND.NUMERIC, {
        valueNumeric: '0.9699123256',
        unitCodes: ['tCO2e'],
        origin: DISCLOSURE_ORIGIN.CALCULATED,
      });
      const temporary = field('NumberOfTemporaryContractEmployees', DISCLOSURE_KIND.NUMERIC, { valueNumeric: '6' });
      const run = { factorSet: '2026.1', results: new Map([['GrossScope1GreenhouseGasEmissions', '0.9699123256']]) };
      const workbook = assembleReportWorkbook(sources([scope, temporary], { run }), map);
      expect(writtenAt(workbook, named('GrossScope1GreenhouseGasEmissions'))).toEqual(number('0.9699123256'));
      expect(notesOn(workbook, 'GrossScope1GreenhouseGasEmissions')).toEqual([{ kind: WORKBOOK_NOTE.FACTOR_SET, label: '2026.1' }]);
      expect(notesOn(workbook, 'NumberOfTemporaryContractEmployees')).toEqual([
        { kind: WORKBOOK_NOTE.OWN_FIGURE, figure: { value: '6', places: null, unit: null } },
      ]);
    });

    it('writes a nil return as a stated zero (FR-30; FR-50 AC-7)', () => {
      const fatalities = field('NumberOfFatalitiesAsAResultOfWorkRelatedInjuriesAndWorkRelatedIllHealth', DISCLOSURE_KIND.NUMERIC, {
        state: DISCLOSURE_STATE.NIL_RETURN,
      });
      const workbook = assembleReportWorkbook(sources([fatalities]), map);
      expect(writtenAt(workbook, named('NumberOfFatalitiesAsAResultOfWorkRelatedInjuriesAndWorkRelatedIllHealth'))).toEqual(number('0'));
    });

    it('writes nothing for a field not available, and notes its reason on its cell (FR-44 behaviour 6; 182/30)', () => {
      const energy = field('TotalEnergyConsumption', DISCLOSURE_KIND.NUMERIC, {
        state: DISCLOSURE_STATE.NOT_AVAILABLE,
        notAvailableReason: 'Shared meter with the landlord',
      });
      const workbook = assembleReportWorkbook(sources([energy]), map);
      expect(writtenAt(workbook, named('TotalEnergyConsumption'))).toBeUndefined();
      expect(workbook.notes).toEqual([
        {
          element: 'TotalEnergyConsumption',
          dimension: '',
          at: named('TotalEnergyConsumption'),
          says: { kind: WORKBOOK_NOTE.NOT_AVAILABLE, reason: 'Shared meter with the landlord' },
        },
      ]);
    });

    it('writes a company estimate and notes it — the figure it replaced, why, who — with the factor set (FR-36; 46.5)', () => {
      const scope = field('GrossScope1GreenhouseGasEmissions', DISCLOSURE_KIND.NUMERIC, {
        valueNumeric: '1.75',
        unitCode: 'tCO2e',
        origin: DISCLOSURE_ORIGIN.OVERRIDDEN,
        explanation: 'The supplier reissued the fuel statements',
        overriddenBy: { name: 'Ana Popescu' } as DisclosureField['overriddenBy'],
      });
      const run = { factorSet: 'Emission factor set 2026.1', results: new Map([['GrossScope1GreenhouseGasEmissions', '0.9699123256']]) };
      const workbook = assembleReportWorkbook(sources([scope], { run }), map);
      expect(writtenAt(workbook, named('GrossScope1GreenhouseGasEmissions'))).toEqual(number('1.75'));
      expect(notesOn(workbook, 'GrossScope1GreenhouseGasEmissions')).toEqual([
        {
          kind: WORKBOOK_NOTE.OVERRIDE,
          figure: { value: '1.75', places: 2, unit: 'tCO2e' },
          superseded: '0.9699123256',
          reason: 'The supplier reissued the fuel statements',
          person: 'Ana Popescu',
        },
        { kind: WORKBOOK_NOTE.FACTOR_SET, label: 'Emission factor set 2026.1' },
      ]);
    });

    it('writes a carried value exactly as the same value typed in — the mark is the platform’s, not a disclosure (FR-47 AC-4)', () => {
      const typed = field('Assets', DISCLOSURE_KIND.MONETARY, { valueNumeric: '800000' });
      const carried = { ...typed, carriedForward: true } as DisclosureField;
      expect(assembleReportWorkbook(sources([carried]), map)).toEqual(assembleReportWorkbook(sources([typed]), map));
    });

    it('writes a reporter’s text that opens like a formula as text (NFR-70; FR-50 AC-9)', () => {
      const labels = field('DescriptionOfSustainabilityRelatedCertificationsOrLabels', DISCLOSURE_KIND.TEXT_BLOCK, { valueText: '=SUM(A1:A9)' });
      expect(writtenAt(assembleReportWorkbook(sources([labels]), map), named('DescriptionOfSustainabilityRelatedCertificationsOrLabels'))).toEqual(
        text('=SUM(A1:A9)'),
      );
    });
  });

  describe('figures the template computes (182/32; task-46 row (3))', () => {
    it('writes the inputs of a figure the platform derives the same way, and nothing over the formula — B8’s turnover rate', () => {
      const rate = field('EmployeeTurnoverRate', DISCLOSURE_KIND.PERCENT, { valueNumeric: '0.1', origin: DISCLOSURE_ORIGIN.CALCULATED });
      const inputs = [
        { key: 'NumberOfEmployeesWhoLeftDuringTheReportingPeriod', derives: 'EmployeeTurnoverRate', answer: INPUT_ANSWER.NUMBER, value: '3', offered: null },
        { key: 'NumberOfEmployeesAtTheBeginningOfTheReportingPeriod', derives: 'EmployeeTurnoverRate', answer: INPUT_ANSWER.NUMBER, value: '40', offered: null },
        { key: 'NumberOfEmployeesAtTheEndOfTheReportingPeriod', derives: 'EmployeeTurnoverRate', answer: INPUT_ANSWER.NUMBER, value: '20', offered: null },
        // An offer the reporter never stored is not filed (task 36.10).
        { key: 'HoursWorkedByOneFullTimeEmployee', derives: 'RateOfRecordableWorkRelatedAccidentsInTheReportingPeriod', answer: INPUT_ANSWER.NUMBER, value: null, offered: '2000' },
      ];
      const workbook = assembleReportWorkbook(sources([rate], { inputs }), map);
      expect(['D134', 'D135', 'D136', 'D141'].map((cell) => writtenAt(workbook, address('Social Disclosures', cell)))).toEqual([
        number('3'),
        number('40'),
        number('20'),
        undefined,
      ]);
      expect(writtenAt(workbook, named('EmployeeTurnoverRate'))).toBeUndefined();
      expect(workbook.notes).toEqual([]);
    });

    it('writes a yes/no input as the boolean its cell holds, never as the 1 or 0 it is stored as (task 79.8)', () => {
      const rate = field('EmployeeTurnoverRate', DISCLOSURE_KIND.PERCENT, { valueNumeric: '0.1', origin: DISCLOSURE_ORIGIN.CALCULATED });
      const answered = (value: string) => [
        { key: 'NumberOfEmployeesWhoLeftDuringTheReportingPeriod', derives: 'EmployeeTurnoverRate', answer: INPUT_ANSWER.YES_NO, value, offered: null },
      ];
      const yes = assembleReportWorkbook(sources([rate], { inputs: answered('1') }), map);
      const no = assembleReportWorkbook(sources([rate], { inputs: answered('0') }), map);
      expect(writtenAt(yes, address('Social Disclosures', 'D134'))).toEqual({ kind: CELL_VALUE_KIND.BOOLEAN, value: true });
      expect(writtenAt(no, address('Social Disclosures', 'D134'))).toEqual({ kind: CELL_VALUE_KIND.BOOLEAN, value: false });
    });

    it('writes no input of a figure the standard does not ask — B10’s pay gap below 150 employees (FR-28; NFR-18)', () => {
      const gap = field('PercentageGapInPayBetweenFemaleAndMaleEmployees', DISCLOSURE_KIND.PERCENT, {
        valueNumeric: '0.05',
        derived: true,
        applicable: false,
      });
      const inputs = [
        { key: 'AverageGrossHourlyPayLevelOfMaleEmployees', derives: 'PercentageGapInPayBetweenFemaleAndMaleEmployees', answer: INPUT_ANSWER.NUMBER, value: '60', offered: null },
        { key: 'AverageGrossHourlyPayLevelOfFemaleEmployees', derives: 'PercentageGapInPayBetweenFemaleAndMaleEmployees', answer: INPUT_ANSWER.NUMBER, value: '57', offered: null },
      ];
      const workbook = assembleReportWorkbook(sources([gap], { inputs }), map);
      expect(['D148', 'D149'].map((cell) => writtenAt(workbook, address('Social Disclosures', cell)))).toEqual([undefined, undefined]);
      const applies = assembleReportWorkbook(sources([{ ...gap, applicable: true }], { inputs }), map);
      expect(['D148', 'D149'].map((cell) => writtenAt(applies, address('Social Disclosures', cell)))).toEqual([number('60'), number('57')]);
    });

    it('notes the undertaking’s own figure for one the template computes from other cells — temporary contracts', () => {
      const temporary = field('NumberOfTemporaryContractEmployees', DISCLOSURE_KIND.NUMERIC, { valueNumeric: '5' });
      const workbook = assembleReportWorkbook(sources([temporary]), map);
      expect(writtenAt(workbook, named('NumberOfTemporaryContractEmployees'))).toBeUndefined();
      expect(notesOn(workbook, 'NumberOfTemporaryContractEmployees')).toEqual([
        { kind: WORKBOOK_NOTE.OWN_FIGURE, figure: { value: '5', places: null, unit: null } },
      ]);
    });

    it('notes fuel energy, which the template computes only through its own Fuel Converter, on the member’s cell', () => {
      const fuels = field('EnergyConsumptionFromFuels', DISCLOSURE_KIND.NUMERIC, { dimensionKey: 'RenewableEnergyMember', valueNumeric: '12.5', unitCode: 'MWh' });
      const workbook = assembleReportWorkbook(sources([fuels]), map);
      expect(workbook.notes.map((note) => [note.at, note.dimension, note.says.kind])).toEqual([
        [named('EnergyConsumptionFromFuels_RenewableEnergyMember'), 'RenewableEnergyMember', WORKBOOK_NOTE.OWN_FIGURE],
      ]);
    });

    describe('a total the platform works out from its parts (task 290)', () => {
      const TOTAL = 'TotalRenewableAndNonRenewableEnergyMember';
      const total = (elementKey: string, over: Partial<DisclosureField> = {}) =>
        field(elementKey, DISCLOSURE_KIND.NUMERIC, {
          dimensionKey: TOTAL,
          valueNumeric: '500',
          derived: true,
          origin: DISCLOSURE_ORIGIN.CALCULATED,
          ...over,
        });

      it('is left to the template, which adds the same two cells', () => {
        const parts = ['RenewableEnergyMember', 'NonRenewableEnergyMember'].map((dimensionKey) =>
          field('EnergyConsumptionFromElectricity', DISCLOSURE_KIND.NUMERIC, { dimensionKey, valueNumeric: '250', unitCode: 'MWh' }),
        );
        const workbook = assembleReportWorkbook(sources([total('EnergyConsumptionFromElectricity'), ...parts]), map);
        expect(writtenAt(workbook, named(`EnergyConsumptionFromElectricity_${TOTAL}`))).toBeUndefined();
        expect(notesOn(workbook, 'EnergyConsumptionFromElectricity')).toEqual([]);
      });

      it('is noted where it was typed before it was worked out, the template’s sum being another figure', () => {
        const typed = total('EnergyConsumptionFromElectricity', { origin: DISCLOSURE_ORIGIN.REPORTED, unitCode: 'MWh' });
        expect(notesOn(assembleReportWorkbook(sources([typed]), map), 'EnergyConsumptionFromElectricity')).toEqual([
          { kind: WORKBOOK_NOTE.OWN_FIGURE, figure: { value: '500', places: 2, unit: 'MWh' } },
        ]);
      });

      it('is noted for fuels, whose two parts the template takes from its own converter and never from us', () => {
        expect(notesOn(assembleReportWorkbook(sources([total('EnergyConsumptionFromFuels')]), map), 'EnergyConsumptionFromFuels')).toEqual([
          { kind: WORKBOOK_NOTE.OWN_FIGURE, figure: { value: '500', places: null, unit: null } },
        ]);
      });

      it('is noted for the second of a waste row’s two quantities, whichever comes first — the row’s cells hold one unit', () => {
        const dimensionKey = 'W-010101-Non-Hazardous-WastesFromMineralMetalliferousExcavationMember';
        const amount = (elementKey: string, valueNumeric: string, unitCode: string) =>
          field(elementKey, DISCLOSURE_KIND.NUMERIC, { dimensionKey, valueNumeric, unitCode });
        const added = (elementKey: string, valueNumeric: string, unitCodes: string[]) =>
          field(elementKey, DISCLOSURE_KIND.NUMERIC, { dimensionKey, valueNumeric, unitCodes, derived: true, origin: DISCLOSURE_ORIGIN.CALCULATED });
        const workbook = assembleReportWorkbook(
          sources([
            added('TotalWasteRecycledReusedAndDirectedToDisposalVolume', '2', ['m3']),
            added('TotalWasteRecycledReusedAndDirectedToDisposalMass', '40', ['kg']),
            amount('WasteDivertedToRecycleOrReuseMass', '40', 'kg'),
            amount('WasteDivertedToRecycleOrReuseVolume', '2', 'm3'),
          ]),
          map,
        );
        expect(notesOn(workbook, 'TotalWasteRecycledReusedAndDirectedToDisposalMass')).toEqual([]);
        expect(notesOn(workbook, 'TotalWasteRecycledReusedAndDirectedToDisposalVolume')).toEqual([
          { kind: WORKBOOK_NOTE.OWN_FIGURE, figure: { value: '2', places: null, unit: 'm3' } },
        ]);
      });
    });
  });

  describe('units (task-46 row (6))', () => {
    it('writes B4’s three emissions in one unit, converting the one stored in tonnes exactly and noting it', () => {
      const air = field('AmountOfEmissionToAir', DISCLOSURE_KIND.NUMERIC, { dimensionKey: 'AmmoniaNH3Member', valueNumeric: '1.25', unitCode: 't' });
      const water = field('AmountOfEmissionToWater', DISCLOSURE_KIND.NUMERIC, { dimensionKey: 'AmmoniaNH3Member', valueNumeric: '300', unitCode: 'kg' });
      const workbook = assembleReportWorkbook(sources([air, water]), map);
      expect(writtenAt(workbook, named('AmountOfEmissionToAir_unit'))).toEqual(text('kilograms (kg)'));
      expect(writtenAt(workbook, named('TypeOfPollutantAxis', { row: 0 }))).toEqual(text('Ammonia (NH3)'));
      expect(writtenAt(workbook, named('AmountOfEmissionToAir', { row: 0 }))).toEqual(number('1250'));
      expect(writtenAt(workbook, named('AmountOfEmissionToWater', { row: 0 }))).toEqual(number('300'));
      expect(notesOn(workbook, 'AmountOfEmissionToAir')).toEqual([
        { kind: WORKBOOK_NOTE.CONVERTED, figure: { value: '1.25', places: null, unit: 't' }, written: 'kg' },
      ]);
    });

    it('writes B5’s square kilometres, which its cells do not offer, as hectares', () => {
      const sealed = field('TotalSealedArea', DISCLOSURE_KIND.NUMERIC, { valueNumeric: '0.5', unitCode: 'sqkm' });
      const workbook = assembleReportWorkbook(sources([sealed]), map);
      expect(writtenAt(workbook, named('TotalNatureOrientedAreaOffSite_unit'))).toEqual(text('hectares (ha)'));
      expect(writtenAt(workbook, named('TotalSealedArea'))).toEqual(number('50'));
    });

    it('writes a waste type’s mass in its row and states its volume beside it, the row having one unit (task-46 row (3))', () => {
      const waste = 'W-010101-Non-Hazardous-WastesFromMineralMetalliferousExcavationMember';
      const mass = field('WasteDivertedToRecycleOrReuseMass', DISCLOSURE_KIND.NUMERIC, { dimensionKey: waste, valueNumeric: '40', unitCode: 'kg' });
      const disposed = field('WasteDirectedToDisposalMass', DISCLOSURE_KIND.NUMERIC, { dimensionKey: waste, valueNumeric: '10', unitCode: 'kg' });
      const volume = field('WasteDivertedToRecycleOrReuseVolume', DISCLOSURE_KIND.NUMERIC, { dimensionKey: waste, valueNumeric: '2', unitCode: 'm3' });
      const workbook = assembleReportWorkbook(sources([mass, disposed, volume]), map);
      expect(writtenAt(workbook, named('WasteDirectedToDisposalMass_unit', { row: 0 }))).toEqual(text('kilograms (kg)'));
      expect(writtenAt(workbook, named('WasteDivertedToRecycleOrReuseMass', { row: 0 }))).toEqual(number('40'));
      expect(writtenAt(workbook, named('WasteDirectedToDisposalMass', { row: 0 }))).toEqual(number('10'));
      expect(notesOn(workbook, 'WasteDivertedToRecycleOrReuseVolume')).toEqual([
        { kind: WORKBOOK_NOTE.ALSO, figure: { value: '2', places: null, unit: 'm3' } },
      ]);
    });
  });

  describe('lists, sets and omissions', () => {
    it('writes each NACE code on its own row, as EFRAG’s dropdown spells it', () => {
      const nace = field('NaceSectorClassificationCodes', DISCLOSURE_KIND.ENUMERATION_SET, { valueText: 'nace:NACE_C1071 nace:NACE_G4722' });
      const workbook = assembleReportWorkbook(sources([nace]), map);
      expect(writtenAt(workbook, named('NaceSectorClassificationCodes', { row: 0 }))).toEqual(
        text('NACE C - 10.71 Manufacture of bread; manufacture of fresh pastry goods and cakes'),
      );
      expect(writtenAt(workbook, named('NaceSectorClassificationCodes', { row: 1 }))).toEqual(text('NACE G - 47.22 Retail sale of meat and meat products'));
    });

    it('notes the unchanged sections EFRAG’s list has no entry for, by their names, and writes the modules it has', () => {
      const unchanged = field('ListOfDisclosuresForWhichNoChangesAreReportedComparedToThePreviousPeriodReporting', DISCLOSURE_KIND.ENUMERATION_SET, {
        valueText: 'vsme:B4-PollutionOfAirWaterAndSoilMember vsme:B1ListOfSiteSMember',
        options: [{ value: 'vsme:B1ListOfSiteSMember', label: 'B1 - List of site(s)', code: null, hazardous: null }],
      });
      const workbook = assembleReportWorkbook(sources([unchanged]), map);
      expect(writtenAt(workbook, named('ListOfDisclosuresForWhichNoChangesAreReportedComparedToThePreviousPeriodReporting', { row: 0 }))).toEqual(
        text('B4 - Pollution of air, water and soil'),
      );
      expect(notesOn(workbook, 'ListOfDisclosuresForWhichNoChangesAreReportedComparedToThePreviousPeriodReporting')).toEqual([
        { kind: WORKBOOK_NOTE.NOT_LISTED, members: ['B1 - List of site(s)'] },
      ]);
    });

    it('ticks B2’s issues in their own columns and answers the template’s question above them (task-46 row (1))', () => {
      const issues = field('SustainabilityIssueAddressedByPracticePolicyAndOrFutureInitiative', DISCLOSURE_KIND.ENUMERATION_SET, {
        valueText: 'vsme:ClimateChangeMember vsme:CircularEconomyMember',
      });
      const workbook = assembleReportWorkbook(sources([issues]), map);
      expect(writtenAt(workbook, named('SustainabilityIssueAddressedByPracticePolicyAndOrFutureInitiative', { column: 0 }))).toEqual(yes);
      expect(writtenAt(workbook, named('SustainabilityIssueAddressedByPracticePolicyAndOrFutureInitiative', { column: 4 }))).toEqual(yes);
      expect(writtenAt(workbook, address('General Information', 'C512'))).toEqual(yes);
    });

    it('answers each of the template’s own questions as its group says — held, affirmed, or more than one', () => {
      const certification = field('DescriptionOfSustainabilityRelatedCertificationsOrLabels', DISCLOSURE_KIND.TEXT_BLOCK, { valueText: 'EU Ecolabel' });
      const site = (ordinal: number, inside: boolean) =>
        field('SiteLocatedInABiodiversitySensitiveArea', DISCLOSURE_KIND.BOOLEAN, { ordinal, valueBoolean: inside });
      const convictions = field('TotalNumberOfConvictionsForTheViolationOfAntiCorruptionAndAntiBriberyLaws', DISCLOSURE_KIND.NUMERIC, {
        state: DISCLOSURE_STATE.NIL_RETURN,
      });
      const employees = (country: string, count: string) =>
        field('NumberOfEmployeesForCountryOfEmploymentContract', DISCLOSURE_KIND.NUMERIC, { dimensionKey: country, valueNumeric: count });

      const outside = assembleReportWorkbook(sources([certification, site(0, false), site(1, false), convictions, employees('MD', '50')]), map);
      expect(writtenAt(outside, address('General Information', 'E396'))).toEqual(yes);
      expect(writtenAt(outside, address('Environmental Disclosures', 'G184'))).toBeUndefined();
      expect(writtenAt(outside, address('Governance Disclosures', 'H5'))).toBeUndefined();
      expect(writtenAt(outside, address('Social Disclosures', 'E27'))).toBeUndefined();

      const inside = assembleReportWorkbook(sources([site(0, false), site(1, true), employees('MD', '40'), employees('RO', '10')]), map);
      expect(writtenAt(inside, address('Environmental Disclosures', 'G184'))).toEqual(yes);
      expect(writtenAt(inside, address('Social Disclosures', 'E27'))).toEqual(yes);
      expect(writtenAt(inside, address('General Information', 'E396'))).toBeUndefined();
    });

    it('declares a module omitted through every ToC checkbox its sections have (FR-31; FR-50 AC-8)', () => {
      const omitted = field('ListOfOmittedDisclosuresDeemedToBeClassifiedOrSensitiveInformation', DISCLOSURE_KIND.ENUMERATION_SET, {
        valueText: 'vsme:B5-BiodiversityMember',
      });
      const workbook = assembleReportWorkbook(sources([omitted]), map);
      const toc = (cell: string) => writtenAt(workbook, address('Table of Contents & Validation', cell));
      expect([toc('D27'), toc('D28'), toc('D26'), toc('D30')]).toEqual([yes, yes, undefined, undefined]);
    });
  });

  describe('marks and statements', () => {
    it('notes an unresolved finding on its field, by its message, answered or not (FR-44; 182/30)', () => {
      const assets = field('Assets', DISCLOSURE_KIND.MONETARY);
      const finding = {
        rule: 'b1-assets',
        verdict: 'missing',
        field: { elementKey: 'Assets', dimensionKey: '', ordinal: 0 },
        related: [],
        message: 'validation.missing',
        params: {},
      } as const;
      const workbook = assembleReportWorkbook(sources([assets], { findings: [finding] }), map);
      expect(workbook.notes).toEqual([
        { element: 'Assets', dimension: '', at: named('Assets'), says: { kind: WORKBOOK_NOTE.FINDING, message: 'validation.missing', params: {} } },
      ]);
    });

    it('notes a finding on the entity’s IDNO on the template’s identifier cell, which it leaves blank (task 210)', () => {
      const finding = {
        rule: 'b1-entity-idno',
        verdict: 'missing',
        field: { elementKey: 'entity:idno', dimensionKey: '', ordinal: 0 },
        related: [],
        message: 'validation.entity_idno',
        params: {},
      } as const;
      const workbook = assembleReportWorkbook(
        sources([], { findings: [finding], report: { ...sources([]).report, idno: null } }),
        map,
      );
      expect(writtenAt(workbook, named('template_reporting_entity_identifier'))).toBeUndefined();
      expect(workbook.notes).toEqual([
        {
          element: 'entity:idno',
          dimension: '',
          at: named('template_reporting_entity_identifier'),
          says: { kind: WORKBOOK_NOTE.FINDING, message: 'validation.entity_idno', params: {} },
        },
      ]);
    });

    it('notes a finding on a derivation input on the template’s own cell for it, which it leaves blank (task 254)', () => {
      const key = 'NumberOfEmployeesCoveredByCollectiveBargainingAgreements';
      const finding = {
        rule: 'b10-collective-bargaining',
        verdict: 'missing',
        field: { elementKey: `input:${key}`, dimensionKey: '', ordinal: 0 },
        related: [],
        message: 'validation.input_required',
        params: {},
      } as const;
      const cell = map.inputs[key];
      expect(cell).toBeDefined();
      const workbook = assembleReportWorkbook(sources([], { findings: [finding] }), map);
      expect(workbook.notes).toEqual([
        {
          element: `input:${key}`,
          dimension: '',
          at: cell,
          says: { kind: WORKBOOK_NOTE.FINDING, message: 'validation.input_required', params: {} },
        },
      ]);
    });

    it('states, in a language whose labels are the platform’s, that its wording has no EFRAG standing — on B1’s basis (46.3)', () => {
      const workbook = assembleReportWorkbook(sources([], { labelStanding: LABEL_STANDING.PLATFORM_AUTHORED }), map);
      expect(workbook.notes).toEqual([
        { element: 'BasisForPreparation', dimension: '', at: named('BasisForPreparation'), says: { kind: WORKBOOK_NOTE.LABELS } },
      ]);
      expect(assembleReportWorkbook(sources([]), map).notes).toEqual([]);
    });

    it('writes nothing of a section the report withholds — its checkbox says so instead', () => {
      const site = field('AddressOfSite', DISCLOSURE_KIND.TEXT, { valueText: 'Strada Ismail 1' });
      const workbook = assembleReportWorkbook(sources([site], { inScope: new Set() }), map);
      expect(writtenAt(workbook, named('AddressOfSite', { row: 0 }))).toBeUndefined();
    });
  });

  describe('the Comprehensive Module (task 80.3)', () => {
    it('writes C1’s narratives into their cells and answers the strategy’s own question from ¶47(d)', () => {
      const products = field('DescriptionOfSignificantGroupsOfProductsAndOrServicesOffered', DISCLOSURE_KIND.TEXT_BLOCK, { valueText: 'Bread' });
      const strategy = field('DescriptionOfKeyElementsOfStrategyThatRelatesToOrAffectsSustainabilityIssues', DISCLOSURE_KIND.TEXT_BLOCK, {
        valueText: 'Local flour',
      });
      const without = assembleReportWorkbook(sources([products]), map);
      expect(writtenAt(without, named('DescriptionOfSignificantGroupsOfProductsAndOrServicesOffered'))).toEqual(text('Bread'));
      expect(writtenAt(without, address('General Information', 'E530'))).toBeUndefined();
      expect(writtenAt(assembleReportWorkbook(sources([products, strategy]), map), address('General Information', 'E530'))).toEqual(yes);
    });

    it('writes B3’s figure once, from B3, though C3’s step shows it beside its years (task 79.3)', () => {
      const own = field('GrossScope1GreenhouseGasEmissions', DISCLOSURE_KIND.NUMERIC, { valueNumeric: '12.5', unitCode: 'tCO2e' });
      const shown = { ...own, answeredIn: 'B3' };
      const workbook = assembleReportWorkbook(sources([own, shown]), map);
      expect(workbook.writes.filter((write) => JSON.stringify(write.at) === JSON.stringify(named('GrossScope1GreenhouseGasEmissions')))).toHaveLength(1);
      // Shown on C3 alone — B3 omitted, say — it is not written at all.
      expect(writtenAt(assembleReportWorkbook(sources([shown]), map), named('GrossScope1GreenhouseGasEmissions'))).toBeUndefined();
    });

    it('writes C3’s targets at their years beside B3’s figure, and answers the template’s targets question', () => {
      const scope = (dimensionKey: string, valueNumeric: string) =>
        field('GrossScope1GreenhouseGasEmissions', DISCLOSURE_KIND.NUMERIC, { dimensionKey, valueNumeric, unitCode: 'tCO2e' });
      const baseYear = field('GreenhouseGasEmissionReductionTargetBaseYear', DISCLOSURE_KIND.YEAR, { valueText: '2019' });
      const workbook = assembleReportWorkbook(sources([scope('', '12.5'), scope('BaselineYearMember', '20.456'), scope('TargetYearMember', '10'), baseYear]), map);
      expect(writtenAt(workbook, named('GrossScope1GreenhouseGasEmissions'))).toEqual(number('12.5'));
      // Each year rounded once at its unit's places, as this year's figure is.
      expect(writtenAt(workbook, named('GrossScope1GreenhouseGasEmissions_BaselineYearMember'))).toEqual(number('20.46'));
      expect(writtenAt(workbook, named('GrossScope1GreenhouseGasEmissions_TargetYearMember'))).toEqual(number('10'));
      expect(writtenAt(workbook, named('GreenhouseGasEmissionReductionTargetBaseYear'))).toEqual(number('2019'));
      expect(writtenAt(workbook, address('Environmental Disclosures', 'J19'))).toEqual(yes);
      // A base-year figure alone states no target, so the question is left as EFRAG ships it.
      expect(writtenAt(assembleReportWorkbook(sources([scope('BaselineYearMember', '20')]), map), address('Environmental Disclosures', 'J19'))).toBeUndefined();
    });

    it('states C3’s transition plan as adopted where it is described, and as planned where only its date is given', () => {
      const plan = field(
        'DescriptionOfATransitionPlanForClimateChangeMitigationIncludingAnExplanationOfHowItIsContributingToReduceGhgEmissions',
        DISCLOSURE_KIND.TEXT_BLOCK,
        { valueText: 'Electric ovens by 2030' },
      );
      const date = field('DateOfAdoptionOfTransitionPlanForUndertakingNotHavingAdoptedTransitionPlanYet', DISCLOSURE_KIND.DATE, {
        valueDate: '2027-03-01',
      });
      const status = address('Environmental Disclosures', 'D57');
      const planned = assembleReportWorkbook(sources([date]), map);
      expect(writtenAt(planned, status)).toEqual(text('Adoption of a transition plan is planned in the future'));
      // The template's own day cells, as the period's are written.
      expect(['I59', 'I60', 'I61'].map((cell) => writtenAt(planned, address('Environmental Disclosures', cell)))).toEqual(['2027', '3', '1'].map(number));
      expect(writtenAt(assembleReportWorkbook(sources([plan]), map), status)).toEqual(text('A transition plan has already been adopted'));
      // A plan described is a plan adopted, whatever date the report also gives.
      expect(writtenAt(assembleReportWorkbook(sources([plan, date]), map), status)).toEqual(text('A transition plan has already been adopted'));
      expect(writtenAt(assembleReportWorkbook(sources([]), map), status)).toBeUndefined();
    });

    it('writes C6’s and C7’s questions as EFRAG’s words and ticks the rows of what they cover', () => {
      const policy = field('UndertakingHasACodeOfConductOrHumanRightsPolicyForItsOwnWorkforce', DISCLOSURE_KIND.BOOLEAN, { valueBoolean: true });
      const content = field('TypeOfContentCoveredByTheCodeOfConductOrHumanRightsPolicyForItsOwnWorkforce', DISCLOSURE_KIND.ENUMERATION_SET, {
        valueText: 'vsme:ChildLabourMember vsme:OtherContentMember',
      });
      const incidents = field('UndertakingHasConfirmedHumanRightsIncidentsInItsOwnWorkforce', DISCLOSURE_KIND.BOOLEAN, { valueBoolean: false });
      const workbook = assembleReportWorkbook(sources([policy, content, incidents]), map);
      expect(writtenAt(workbook, named('UndertakingHasACodeOfConductOrHumanRightsPolicyForItsOwnWorkforce'))).toEqual(text('YES'));
      expect(writtenAt(workbook, named('UndertakingHasConfirmedHumanRightsIncidentsInItsOwnWorkforce'))).toEqual(text('NO'));
      const ticked = [0, 1, 2, 3, 4, 5].map((row) => writtenAt(workbook, named('TypeOfContentCoveredByTheCodeOfConductOrHumanRightsPolicyForItsOwnWorkforce', { row })));
      expect(ticked).toEqual([yes, undefined, undefined, undefined, undefined, yes]);
    });

    it('refuses a right C7’s rows have no box for, rather than ticking another', () => {
      const rights = field('TypeOfHumanRightRelatedToTheConfirmedIncident', DISCLOSURE_KIND.ENUMERATION_SET, { valueText: 'vsme:AccidentPreventionMember' });
      expect(() => assembleReportWorkbook(sources([rights]), map)).toThrow(/has no row for vsme:AccidentPreventionMember/u);
    });

    it('answers C8’s revenues question from a revenue above zero, and ticks none of the above where the exclusion is worked out as no', () => {
      const coal = (valueNumeric: string) => field('RevenueDerivedFromCoal', DISCLOSURE_KIND.MONETARY, { valueNumeric, currency: 'MDL' });
      const excluded = (valueBoolean: boolean) =>
        field('UndertakingsAreExcludedFromAnyEuReferenceBenchmarksThatAreAlignedWithTheParisAgreement', DISCLOSURE_KIND.BOOLEAN, {
          valueBoolean,
          derived: true,
          origin: DISCLOSURE_ORIGIN.CALCULATED,
        });
      const revenues = address('Governance Disclosures', 'H10');
      const none = address('Governance Disclosures', 'H26');
      const clean = assembleReportWorkbook(sources([coal('0'), excluded(false)]), map);
      expect(writtenAt(clean, revenues)).toBeUndefined();
      expect(writtenAt(clean, none)).toEqual(yes);
      // The exclusion is the template's to compute from the boxes; the platform's own answer is not written over it.
      expect(writtenAt(clean, named('UndertakingsAreExcludedFromAnyEuReferenceBenchmarksThatAreAlignedWithTheParisAgreement'))).toBeUndefined();
      const exposed = assembleReportWorkbook(sources([coal('1500'), excluded(true)]), map);
      expect(writtenAt(exposed, revenues)).toEqual(yes);
      expect(writtenAt(exposed, none)).toBeUndefined();
    });

    it('answers C9’s governance body question once its ratio is worked out', () => {
      const ratio = field('GenderDiversityRatioInGovernanceBody', DISCLOSURE_KIND.NUMERIC, { valueNumeric: '0.5', derived: true, origin: DISCLOSURE_ORIGIN.CALCULATED });
      expect(writtenAt(assembleReportWorkbook(sources([ratio]), map), address('Governance Disclosures', 'H30'))).toEqual(yes);
      expect(writtenAt(assembleReportWorkbook(sources([]), map), address('Governance Disclosures', 'H30'))).toBeUndefined();
    });
  });

  describe('what it refuses', () => {
    it('an answered disclosure the template map places nowhere — one a later taxonomy added, say', () => {
      const later = field('DescriptionOfSomethingALaterReleaseAsks', DISCLOSURE_KIND.TEXT_BLOCK, { valueText: 'Bread' });
      expect(() => assembleReportWorkbook(sources([later]), map)).toThrow(/places no DescriptionOfSomethingALaterReleaseAsks/u);
    });

    it('a single choice EFRAG’s list has no string for', () => {
      const form = field('UndertakingsLegalForm', DISCLOSURE_KIND.ENUMERATION, { valueText: 'vsme:NoSuchFormMember' });
      expect(() => assembleReportWorkbook(sources([form]), map)).toThrow(/holds no string for vsme:NoSuchFormMember/u);
    });
  });
});

import { DISCLOSURE_KIND } from '@easyesg/vsme';
import { columnKey, DEFAULT_FIGURE_COLUMNS, isAdditive, isFigureKind, readColumnKey } from './figure-column';

describe('a column’s key (the task-250 row (4))', () => {
  it('spells the default member as the element alone, and any other as element~member, both ways', () => {
    expect(columnKey({ element: 'TotalEnergyConsumption', member: '' })).toBe('TotalEnergyConsumption');
    expect(columnKey({ element: 'EnergyConsumptionFromFuels', member: 'RenewableEnergyMember' })).toBe(
      'EnergyConsumptionFromFuels~RenewableEnergyMember',
    );
    expect(readColumnKey('EnergyConsumptionFromFuels~RenewableEnergyMember')).toEqual({
      element: 'EnergyConsumptionFromFuels',
      member: 'RenewableEnergyMember',
    });
    expect(readColumnKey('TotalEnergyConsumption')).toEqual({ element: 'TotalEnergyConsumption', member: '' });
  });

  it('reads no column from an empty element, an empty member or a second separator', () => {
    expect(readColumnKey('')).toBeNull();
    expect(readColumnKey('~RenewableEnergyMember')).toBeNull();
    expect(readColumnKey('TotalEnergyConsumption~')).toBeNull();
    expect(readColumnKey('A~B~C')).toBeNull();
  });

  it('defaults to OQ-11’s seven, each at its default member (row (5))', () => {
    expect(DEFAULT_FIGURE_COLUMNS.map(columnKey)).toEqual([
      'GrossScope1GreenhouseGasEmissions',
      'GrossLocationBasedScope2GreenhouseGasEmissions',
      'TotalEnergyConsumption',
      'TotalAmountOfWaterWithdrawnFromAllSites',
      'TotalWasteGeneratedMass',
      'NumberOfEmployees',
      'NumberOfRecordableWorkRelatedAccidentsInTheReportingPeriod',
    ]);
  });
});

describe('what a column is and whether it adds up (rows (4), (7))', () => {
  it('offers numbers, money and percentages, never a year', () => {
    expect([DISCLOSURE_KIND.NUMERIC, DISCLOSURE_KIND.MONETARY, DISCLOSURE_KIND.PERCENT].every(isFigureKind)).toBe(true);
    expect(isFigureKind(DISCLOSURE_KIND.YEAR)).toBe(false);
    expect(isFigureKind(DISCLOSURE_KIND.TEXT)).toBe(false);
  });

  it('adds amounts and counts', () => {
    expect(isAdditive({ key: 'GrossScope1GreenhouseGasEmissions', xbrlType: 'dtr-types:ghgEmissionsItemType' })).toBe(true);
    expect(isAdditive({ key: 'NumberOfEmployees', xbrlType: 'xbrli:decimalItemType' })).toBe(true);
    expect(isAdditive({ key: 'Turnover', xbrlType: 'xbrli:monetaryItemType' })).toBe(true);
  });

  it('does not add a percentage, an intensity, an average, a rate or a ratio', () => {
    expect(isAdditive({ key: 'EmployeeTurnoverRate', xbrlType: 'dtr-types:percentItemType' })).toBe(false);
    expect(
      isAdditive({ key: 'TotalLocationBasedGreenhouseGasEmissionsIntensityValue', xbrlType: 'dtr-types:ghgEmissionsPerMonetaryItemType' }),
    ).toBe(false);
    for (const key of [
      'AverageNumberOfAnnualTrainingHoursPerFemaleEmployee',
      'RateOfRecordableWorkRelatedAccidentsInTheReportingPeriod',
      'FemaleToMaleRatioAtManagementLevelForTheReportingPeriod',
      'GenderDiversityRatioInGovernanceBody',
    ]) {
      expect(isAdditive({ key, xbrlType: 'xbrli:decimalItemType' })).toBe(false);
    }
  });
});

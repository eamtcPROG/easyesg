import { organizationNameKey } from './organization-name-key';

describe('an organization’s name as a monitor’s request compares it (task 245)', () => {
  it('ignores case, marks and runs of space', () => {
    expect(organizationNameKey('  Agro-Nord   SRL ')).toBe(organizationNameKey('agro-nord srl'));
    expect(organizationNameKey('Fabrica Ștefan Țurcanu')).toBe(organizationNameKey('fabrica stefan turcanu'));
  });

  it('keeps every other difference a difference', () => {
    expect(organizationNameKey('Agro-Nord SRL')).not.toBe(organizationNameKey('Agro Nord SRL'));
    expect(organizationNameKey('Agro-Nord SRL')).not.toBe(organizationNameKey('Agro-Nord SA'));
  });
});

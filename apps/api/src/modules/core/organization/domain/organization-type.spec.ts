import { foundsFirstEntity, holdsReports } from './organization-type';

describe('what an organization’s type decides (task 116)', () => {
  it('founds the first reporting entity for a direct SME and for no other type', () => {
    expect(foundsFirstEntity('direct_sme')).toBe(true);
    expect(foundsFirstEntity('advisor')).toBe(false);
    expect(foundsFirstEntity('monitor')).toBe(false);
    expect(foundsFirstEntity('monitoring')).toBe(false);
  });

  it('refuses reports to the advisor and monitor types alone', () => {
    expect(holdsReports('advisor')).toBe(false);
    expect(holdsReports('monitor')).toBe(false);
    expect(holdsReports('direct_sme')).toBe(true);
    expect(holdsReports('monitoring')).toBe(true);
  });
});

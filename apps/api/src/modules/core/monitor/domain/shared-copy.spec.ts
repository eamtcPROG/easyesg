import { COMPLETION_STATUS } from '@api/modules/core/validation/models/roll-up.model';
import { SHARED_REPORT_STATE, type HeldCopy, type SharedReportSource } from '../models/shared-copy.model';
import { copyAgrees, sharedReportOf } from './shared-copy';

const FILED_ON = { date: '2027-04-20', timezone: 'Europe/Chisinau' };
const ENERGY = { elementKey: 'EnergyConsumption', dimensionKey: '', ordinal: 0, value: '120.50', unitCode: 'MWh' };
const SITE_ENERGY = { ...ENERGY, dimensionKey: 'SiteMember', ordinal: 1, value: '40' };

const source = (overrides: Partial<SharedReportSource> = {}): SharedReportSource => ({
  filedOn: null,
  counts: { resolved: 3, reasoned: 0, outstanding: 1 },
  figures: [ENERGY, SITE_ENERGY],
  ...overrides,
});

const heldFrom = (from: SharedReportSource): HeldCopy => ({
  reportId: 'report',
  report: sharedReportOf(from),
  figures: [...from.figures].reverse(),
});

describe('sharedReportOf (task 249.1; OQ-63)', () => {
  it('reads a draft with its roll-up’s status and whole percent', () => {
    expect(sharedReportOf(source())).toEqual({
      state: SHARED_REPORT_STATE.DRAFT,
      completionStatus: COMPLETION_STATUS.IN_PROGRESS,
      completionPercent: 75,
      filedOn: null,
    });
  });

  it('reads a report whose mark stands as filed, carrying its date and zone', () => {
    expect(sharedReportOf(source({ filedOn: FILED_ON }))).toMatchObject({ state: SHARED_REPORT_STATE.FILED, filedOn: FILED_ON });
  });

  it('reads a report never validated as not started, with no percentage rather than a zero', () => {
    expect(sharedReportOf(source({ counts: null }))).toMatchObject({
      completionStatus: COMPLETION_STATUS.NOT_STARTED,
      completionPercent: null,
    });
  });
});

describe('copyAgrees (task 249.3; FR-229 behaviour 5)', () => {
  it('agrees with a copy holding every figure, in any order, and the same progress row', () => {
    expect(copyAgrees({ held: heldFrom(source()), source: source() })).toBe(true);
  });

  it('agrees that nothing held matches nothing shared', () => {
    expect(copyAgrees({ held: null, source: null })).toBe(true);
  });

  it('disagrees where a shared report was never copied, or a copy outlived what was shared', () => {
    expect(copyAgrees({ held: null, source: source() })).toBe(false);
    expect(copyAgrees({ held: heldFrom(source()), source: null })).toBe(false);
  });

  it('disagrees on a value, on a unit, and on a figure missing or extra', () => {
    const held = heldFrom(source());
    expect(copyAgrees({ held, source: source({ figures: [{ ...ENERGY, value: '120.5' }, SITE_ENERGY] }) })).toBe(false);
    expect(copyAgrees({ held, source: source({ figures: [{ ...ENERGY, unitCode: 'GJ' }, SITE_ENERGY] }) })).toBe(false);
    expect(copyAgrees({ held, source: source({ figures: [ENERGY] }) })).toBe(false);
    expect(copyAgrees({ held: { ...held, figures: [ENERGY] }, source: source() })).toBe(false);
  });

  it('tells two figures of one element apart by their axis member and position', () => {
    const moved = { ...SITE_ENERGY, ordinal: 2 };
    expect(copyAgrees({ held: heldFrom(source()), source: source({ figures: [ENERGY, moved] }) })).toBe(false);
  });

  it('disagrees on the progress row — a filed mark, a status, a percentage — though every figure matches', () => {
    const held = heldFrom(source());
    expect(copyAgrees({ held, source: source({ filedOn: FILED_ON }) })).toBe(false);
    expect(copyAgrees({ held, source: source({ counts: { resolved: 4, reasoned: 0, outstanding: 0 } }) })).toBe(false);
    expect(copyAgrees({ held, source: source({ counts: { resolved: 2, reasoned: 0, outstanding: 1 } }) })).toBe(false);
    expect(copyAgrees({ held: heldFrom(source({ filedOn: FILED_ON })), source: source({ filedOn: { ...FILED_ON, date: '2027-04-21' } }) })).toBe(false);
  });
});

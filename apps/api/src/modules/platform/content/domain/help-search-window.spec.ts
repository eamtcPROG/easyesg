import { helpSearchWindow } from './help-search-window';

describe('helpSearchWindow', () => {
  it('runs from the twenty-ninth day before today to today, thirty in all', () => {
    expect(helpSearchWindow({ today: '2026-12-01', days: 30 })).toEqual({ from: '2026-11-02', to: '2026-12-01' });
  });

  it('is today alone for a window of one day', () => {
    expect(helpSearchWindow({ today: '2026-03-01', days: 1 })).toEqual({ from: '2026-03-01', to: '2026-03-01' });
  });
});

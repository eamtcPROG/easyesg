import { ReadingGathering } from './reading-gathering';

describe('ReadingGathering', () => {
  it('counts per article and day, and hands each count over once', () => {
    const gathering = new ReadingGathering();
    gathering.add({ key: 'a', day: '2026-12-01' });
    gathering.add({ key: 'a', day: '2026-12-01' });
    gathering.add({ key: 'a', day: '2026-12-02' });
    gathering.add({ key: 'b', day: '2026-12-01' });

    expect(gathering.take()).toEqual([
      { key: 'a', day: '2026-12-01', readings: 2 },
      { key: 'a', day: '2026-12-02', readings: 1 },
      { key: 'b', day: '2026-12-01', readings: 1 },
    ]);
    expect(gathering.take()).toEqual([]);
  });
});

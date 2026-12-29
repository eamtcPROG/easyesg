import { describe, expect, it } from 'vitest';
import { startToAskAbout } from './start-to-ask-about';

describe('startToAskAbout', () => {
  it('asks about a day', () => {
    expect(startToAskAbout('2026-04-01')).toBe('2026-04-01');
  });

  it.each(['', '0002-04-01', '0020-04-01', '0202-04-01'])('asks nothing of %j', (start) => {
    expect(startToAskAbout(start)).toBeNull();
  });
});

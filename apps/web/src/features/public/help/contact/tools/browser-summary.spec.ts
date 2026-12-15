import { describe, expect, it } from 'vitest';
import { browserSummaryOf } from './browser-summary';

describe('browserSummaryOf (S-34; task 236)', () => {
  it.each([
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36',
      'Chrome 141 · Windows',
    ],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0',
      'Edge 141 · Windows',
    ],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:144.0) Gecko/20100101 Firefox/144.0', 'Firefox 144 · Linux'],
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Safari/605.1.15',
      'Safari 18 · macOS',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1',
      'Safari 18 · iOS',
    ],
    [
      'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',
      'Chrome 141 · Android',
    ],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 OPR/120.0.0.0 Chrome/135.0.0.0', 'Opera 120 · Windows'],
    [
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/141.0.7390.37 Safari/537.36',
      'Chrome 141 · Linux',
    ],
  ])('reads %j as %j', (userAgent, expected) => {
    expect(browserSummaryOf(userAgent)).toBe(expected);
  });

  it('names what it recognises and leaves out the rest, or answers nothing', () => {
    expect(browserSummaryOf('curl/8.7.1')).toBeNull();
    // A word ending in *Chrome* that is not the headless one is not Chrome.
    expect(browserSummaryOf('NotChrome/9')).toBeNull();
    expect(browserSummaryOf('SomeBot (Windows NT 10.0)')).toBe('Windows');
    expect(browserSummaryOf(null)).toBeNull();
    expect(browserSummaryOf('   ')).toBeNull();
  });
});

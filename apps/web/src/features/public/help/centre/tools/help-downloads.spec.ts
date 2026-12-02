import { describe, expect, it } from 'vitest';
import { helpDownloadHref } from './help-downloads';

describe('a download’s address', () => {
  it('is the api’s path under this origin, in the help’s language', () => {
    expect(helpDownloadHref({ key: 'data-checklist', locale: 'ru' })).toBe(
      '/api/v1/content/help/downloads/data-checklist/file?locale=ru',
    );
  });

  it('keeps a key a single segment', () => {
    expect(helpDownloadHref({ key: 'a/b', locale: 'ro' })).toBe('/api/v1/content/help/downloads/a%2Fb/file?locale=ro');
  });
});

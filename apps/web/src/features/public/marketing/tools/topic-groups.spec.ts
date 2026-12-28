import { LOCALES } from '@easyesg/i18n';
import sharedEn from '@easyesg/i18n/catalogues/en.json';
import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import ro from '@/messages/ro.json';
import ru from '@/messages/ru.json';
import { TOPIC_GROUPS } from './topic-groups';

/**
 * The page says *eleven topics*, so there are eleven, they are the report's own modules, and each has a name.
 *
 * Read from the catalogues rather than through a render: a code missing from one renders as nothing at all, since
 * `getMessageFallback` answers `''` (UX-97), so the page could lose a topic with no error anywhere.
 */
const OWN = { ro, en, ru } as const;
const CODES: readonly string[] = TOPIC_GROUPS.flatMap((group) => group.topics);

describe('the home’s topics', () => {
  it('are the Basic Module’s eleven, each once and in order', () => {
    const basic = Object.keys(sharedEn.core.export.document.modules).filter((code) => code.startsWith('B'));
    expect(CODES).toEqual(basic);
    expect(CODES).toHaveLength(11);
  });

  it.each(LOCALES)('each has a name in %s, and nothing else is named', (locale) => {
    const names: Readonly<Record<string, string>> = OWN[locale].marketing.topics.names;
    expect(Object.keys(names)).toEqual(CODES);
    for (const code of CODES) expect(names[code], code).toMatch(/\S/);
  });
});

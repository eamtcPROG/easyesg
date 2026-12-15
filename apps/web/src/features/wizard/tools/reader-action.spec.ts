import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import { READ_ONLY_CAUSE } from '@/lib/read-only-cause';
import en from '@/messages/en.json';
import ro from '@/messages/ro.json';
import ru from '@/messages/ru.json';
import { readerAction } from './reader-action';

/**
 * A reader's *what now* by read-only cause (task 272), worded from this app's real catalogues — so a cause the catalogue
 * leaves unworded in any locale fails here, where `typecheck` sees only Romanian's keys.
 */
const CATALOGUES = { ro, en, ru } as const;
const CAUSES = Object.values(READ_ONLY_CAUSE);

const lineIn = (locale: keyof typeof CATALOGUES) => (cause: (typeof CAUSES)[number] | null) =>
  readerAction({
    cause,
    t: createTranslator({
      locale,
      messages: CATALOGUES[locale],
      namespace: 'organization.wizard.readerAction',
      onError: (error) => {
        throw error;
      },
    }),
  });

describe('readerAction', () => {
  it('answers null for a reader who may write, whose *what now* is the rule’s', () => {
    expect(lineIn('ro')(null)).toBeNull();
  });

  it.each(Object.keys(CATALOGUES) as (keyof typeof CATALOGUES)[])('words every cause apart in %s — UX-13 keeps them apart', (locale) => {
    const lines = CAUSES.map(lineIn(locale));
    for (const line of lines) expect(line?.trim()).toBeTruthy();
    expect(new Set(lines).size).toBe(CAUSES.length);
  });

  it('tells a view-only member who resolves it, and a monitor’s officer that the company does', () => {
    expect(lineIn('en')(READ_ONLY_CAUSE.VIEWER)).toBe('An editor or an organization administrator can resolve it.');
    expect(lineIn('en')(READ_ONLY_CAUSE.MONITOR)).toBe('The company resolves it in its report.');
  });
});

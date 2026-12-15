import { render, screen } from '@testing-library/react';
import { IntlProvider, useFormatter, useTranslations } from 'use-intl';
import { describe, expect, it } from 'vitest';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats, messages } from '~/i18n';
import consoleWords from '~/messages/ro/console.json';
import names from '~/messages/ro/names.json';
import { ScreenWords } from './screen-words';

const WORDS = { names };

/** A part of a screen: one of its words, one of the chrome's, and a moment by a named format. */
function Part() {
  const format = useFormatter();
  return (
    <ul>
      <li>{useTranslations('platform.names.locales')('en')}</li>
      <li>{useTranslations('chrome')('skipLink')}</li>
      <li>{format.dateTime(Date.UTC(2026, 11, 14, 22, 30), 'stamp')}</li>
    </ul>
  );
}

describe('ScreenWords (task 277.2)', () => {
  it('adds a screen’s words to the console’s, its formats and its time zone', () => {
    const wordsAtRoot = (part: React.ReactNode) => (
      <IntlProvider locale={CONSOLE_LOCALE} messages={messages} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
        {part}
      </IntlProvider>
    );

    render(wordsAtRoot(<ScreenWords platform={WORDS}><Part /></ScreenWords>));

    const [locale, skipLink, moment] = screen.getAllByRole('listitem').map((item) => item.textContent);
    expect(locale).toBe(names.locales.en);
    expect(skipLink).toBe(consoleWords.chrome.skipLink);
    // Chișinău is two hours ahead in December, so the stamp has turned to the fifteenth.
    expect(moment).toMatch(/^15 .*00:30/u);
  });
});

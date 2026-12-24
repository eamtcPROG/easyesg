import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LanguageSwitcher } from './language-switcher';
import { SWITCHER_TONE, type SwitcherTone } from './language-switcher-vocabulary';

/** What the trigger draws, and what it is called, on each surface it sits on. */
const LANGUAGES = [
  { code: 'ro', label: 'Română' },
  { code: 'ru', label: 'Русский' },
] as const;

const draw = (tone?: SwitcherTone) => {
  render(
    <LanguageSwitcher
      label="Язык интерфейса"
      current={LANGUAGES[1]}
      locales={LANGUAGES}
      renderItem={(entry) => <a href={`/${entry.code}`}>{entry.label}</a>}
      tone={tone}
    />,
  );
  return screen.getByRole('button');
};

describe('LanguageSwitcher', () => {
  it.each([undefined, SWITCHER_TONE.DEFAULT, SWITCHER_TONE.HEADER])('draws and says the language, tone %s', (tone) => {
    const trigger = draw(tone);
    expect(trigger).toHaveTextContent(/^Русский$/);
    expect(trigger).toHaveAccessibleName('Язык интерфейса: Русский');
  });

  it('draws the code on a band of bare links, and says the language with it', () => {
    const trigger = draw(SWITCHER_TONE.CODE);
    expect(trigger).toHaveTextContent(/^RU$/);
    expect(trigger).toHaveAccessibleName('Язык интерфейса: Русский (RU)');
  });
});

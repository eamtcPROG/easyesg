import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { LINE_ENTRY } from '../../tools/line-entry';
import { LineBar } from './line-bar';

const WORDS = ro.organization.calculator;

const draw = (props: Partial<Parameters<typeof LineBar>[0]>) => {
  const onEntry = vi.fn();
  const { container } = render(
    <NextIntlClientProvider locale="ro" messages={ro}>
      <LineBar
        name="Gaze naturale"
        entry={LINE_ENTRY.FIGURE}
        offersMonths
        onEntry={onEntry}
        replacing={false}
        onReplace={null}
        {...props}
      />
    </NextIntlClientProvider>,
  );
  return { container, onEntry };
};

/** A line's bar (task 291): each of its two controls only where it can do something. */
describe('LineBar', () => {
  it('names its two views for the line they enter', async () => {
    const { onEntry } = draw({});
    expect(screen.getByRole('radiogroup', { name: 'Cum introduceți Gaze naturale' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: WORDS.line.entry.figure })).toBeChecked();
    expect(screen.queryByRole('button', { name: WORDS.override.replace })).toBeNull();

    await userEvent.click(screen.getByRole('radio', { name: WORDS.line.entry.months }));
    expect(onEntry).toHaveBeenCalledExactlyOnceWith(LINE_ENTRY.MONTHS);
  });

  it('says that the form it opens is open', () => {
    draw({ offersMonths: false, onReplace: vi.fn(), replacing: true });
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.getByRole('button', { name: WORDS.override.replace })).toHaveAttribute('aria-expanded', 'true');
  });

  it('is not drawn at all where it would hold nothing', () => {
    expect(draw({ offersMonths: false }).container).toBeEmptyDOMElement();
  });
});

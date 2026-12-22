import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { LineName } from './line-name';

const WORDS = ro.organization.calculator.line;
const RENAME = 'Redenumiți Gaze naturale';

const draw = (props: { readonly readOnly?: boolean; readonly own?: string; readonly answer?: string | null } = {}) => {
  const onName = vi.fn(() => props.answer ?? null);
  render(
    <NextIntlClientProvider locale="ro" messages={ro}>
      <LineName name="Gaze naturale" own={props.own ?? ''} readOnly={props.readOnly ?? false} onName={onName} />
    </NextIntlClientProvider>,
  );
  return { onName, user: userEvent.setup() };
};

/** A line renamed in its heading (task 291): what each key keeps, and where the reader is left. */
describe('LineName', () => {
  it('keeps the name on Enter and hands the focus back to the pencil', async () => {
    const { onName, user } = draw();
    await user.click(screen.getByRole('button', { name: RENAME }));
    const field = screen.getByRole('textbox', { name: WORDS.description });
    expect(field).toHaveFocus();
    await user.type(field, 'Cuptorul mare{Enter}');

    expect(onName).toHaveBeenCalledExactlyOnceWith('Cuptorul mare');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('button', { name: RENAME })).toHaveFocus();
  });

  it('keeps nothing on Escape', async () => {
    const { onName, user } = draw({ own: 'Cuptorul' });
    await user.click(screen.getByRole('button', { name: RENAME }));
    await user.type(screen.getByRole('textbox'), ' mare{Escape}');

    expect(onName).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: RENAME })).toHaveFocus();
  });

  it('keeps what was typed when the field is left, and takes no focus back from where the reader went', async () => {
    const { onName, user } = draw();
    await user.click(screen.getByRole('button', { name: RENAME }));
    await user.type(screen.getByRole('textbox'), 'Cuptorul');
    await user.click(document.body);

    expect(onName).toHaveBeenCalledExactlyOnceWith('Cuptorul');
    expect(screen.getByRole('button', { name: RENAME })).not.toHaveFocus();
  });

  it('stays open with the reason where the name is refused', async () => {
    const { user } = draw({ answer: 'Numele este prea lung.' });
    await user.click(screen.getByRole('button', { name: RENAME }));
    await user.type(screen.getByRole('textbox'), 'x{Enter}');

    expect(screen.getByRole('textbox')).toHaveAccessibleDescription(/Numele este prea lung\./u);
  });

  it('is a heading alone to a reader who may not write', () => {
    draw({ readOnly: true });
    expect(screen.getByRole('heading', { level: 3, name: 'Gaze naturale' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

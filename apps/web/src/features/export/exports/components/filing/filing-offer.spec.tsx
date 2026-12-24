import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import ro from '@/messages/ro.json';
import { FilingOffer } from './filing-offer';

const WORDS = ro.organization.exports.filing;

const draw = (props: { readonly exported: boolean; readonly opened?: boolean }) => {
  const onOpen = vi.fn();
  render(
    <NextIntlClientProvider locale="ro" messages={ro}>
      <FilingOffer titleId="filing" exported={props.exported} opened={props.opened ?? false} onOpen={onOpen} />
    </NextIntlClientProvider>,
  );
  return onOpen;
};

/** S-11's *Mark as filed* before, after and while (task 291). */
describe('FilingOffer', () => {
  it('is there and unavailable before a file exists, and the control itself says why', async () => {
    const onOpen = draw({ exported: false });
    const open = screen.getByRole('button', { name: WORDS.open });
    expect(open).toBeDisabled();
    expect(open).toHaveAccessibleDescription(WORDS.waiting);
    await userEvent.click(open);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('opens the form once one does, with nothing left to wait for', async () => {
    const onOpen = draw({ exported: true });
    expect(screen.queryByText(WORDS.waiting)).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: WORDS.open }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('leaves the act to the form while it is open', () => {
    draw({ exported: true, opened: true });
    expect(screen.queryByRole('button')).toBeNull();
  });
});

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { describe, expect, it, vi } from 'vitest';
import en from '@/messages/en.json';
import { AnsweredCard } from './answered-card';

/** The answered line above a step's questions (task 290). English, so the two halves of the line read apart. */
const words = en.organization.wizard.answered;

const draw = (over: Partial<Parameters<typeof AnsweredCard>[0]> = {}) => {
  const onFilter = vi.fn();
  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="Europe/Chisinau">
      <AnsweredCard asked={16} answered={3} filtering={false} onFilter={onFilter} {...over} />
    </NextIntlClientProvider>,
  );
  return onFilter;
};

describe('AnsweredCard', () => {
  it('says how many are answered and how many are left, and offers the filter', async () => {
    const onFilter = draw();
    expect(screen.getByText('3 of 16 answered')).toBeInTheDocument();
    expect(screen.getByText('13 not answered yet')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('switch', { name: words.filter }));
    expect(onFilter).toHaveBeenCalledWith(true);
  });

  it('says it in one line once everything is answered, with nothing to filter', () => {
    draw({ asked: 4, answered: 4 });
    expect(screen.getByText('All 4 answered')).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('keeps the switch while it is on, so a reader who answers the last one can turn it off', async () => {
    const onFilter = draw({ asked: 4, answered: 4, filtering: true });
    await userEvent.click(screen.getByRole('switch', { name: words.filter }));
    expect(onFilter).toHaveBeenCalledWith(false);
  });

  it('draws nothing where the step asks nothing', () => {
    draw({ asked: 0, answered: 0 });
    expect(screen.queryByText(/answered/u)).toBeNull();
  });
});

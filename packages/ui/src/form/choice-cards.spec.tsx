import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChoiceCards, type ChoiceCardOption } from './choice-cards';
import { CHOICE_ICON } from './choice-cards-vocabulary';

const OPTIONS: readonly ChoiceCardOption[] = [
  { value: 'pdf', icon: CHOICE_ICON.DOCUMENT, title: 'PDF', purpose: 'To read and send on.', description: 'Tagged.' },
  { value: 'xlsx', icon: CHOICE_ICON.SPREADSHEET, title: 'Excel', purpose: 'To file.', description: 'EFRAG’s own.' },
];

describe('ChoiceCards', () => {
  it('names each radio by its title and describes it by the rest', () => {
    render(<ChoiceCards label="Format" options={OPTIONS} value="pdf" onValueChange={() => undefined} />);

    expect(screen.getByRole('radiogroup', { name: 'Format' })).toBeInTheDocument();
    const pdf = screen.getByRole('radio', { name: 'PDF' });
    expect(pdf).toBeChecked();
    expect(pdf).toHaveAccessibleDescription('To read and send on. Tagged.');
    expect(screen.getByRole('radio', { name: 'Excel' })).not.toBeChecked();
  });

  it('chooses from anywhere on the card', async () => {
    const onValueChange = vi.fn();
    render(<ChoiceCards label="Format" options={OPTIONS} value="pdf" onValueChange={onValueChange} />);

    await userEvent.click(screen.getByText('EFRAG’s own.'));
    expect(onValueChange).toHaveBeenCalledWith('xlsx');
  });

  it('has nothing chosen until something is, and says what is wrong with that', () => {
    render(
      <ChoiceCards
        label="Format"
        options={OPTIONS}
        value={undefined}
        onValueChange={() => undefined}
        error="Choose a format."
      />,
    );

    expect(screen.getAllByRole('radio').filter((radio) => (radio as HTMLInputElement).checked)).toEqual([]);
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('radiogroup')).toHaveAccessibleDescription('Choose a format.');
  });
});

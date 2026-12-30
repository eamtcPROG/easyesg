import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import userEvent from '@testing-library/user-event';
import { Combobox, type ComboboxOption } from './combobox';

/**
 * The combobox contract (task 30.4.1) — the parts that render identically when broken.
 *
 * Its keyboard and ARIA behaviour is **not** a library's here: Radix publishes no combobox, so
 * `aria-activedescendant`, the roles and the arrow handling are this file's and have to be pinned
 * by something. A browser journey cannot see any of them.
 */
const OPTIONS: ComboboxOption[] = [
  { value: '10.7', label: 'Fabricarea produselor de brutărie', description: '10.7' },
  { value: '10.71', label: 'Fabricarea pâinii', description: '10.71' },
  { value: '10.72', label: 'Fabricarea biscuiţilor', description: '10.72' },
];

const STRINGS = {
  promptLabel: 'Type to search',
  emptyLabel: 'Nothing matched',
  loadingLabel: 'Searching',
};

function Harness({
  options = OPTIONS,
  loading = false,
  onValueChange = vi.fn(),
}: {
  options?: ComboboxOption[];
  loading?: boolean;
  onValueChange?: (value: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [value, setValue] = useState('');
  return (
    <Combobox
      label="Activity"
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange(next);
      }}
      query={query}
      onQueryChange={setQuery}
      options={options}
      loading={loading}
      {...STRINGS}
    />
  );
}

describe('Combobox', () => {
  it('is described by the ids a disclosure field gives it (task 241)', () => {
    render(
      <Combobox label="Activity" value="" onValueChange={vi.fn()} query="" onQueryChange={vi.fn()} options={OPTIONS}
        describedBy="field-help field-message" {...STRINGS} />,
    );
    expect(screen.getByRole('combobox', { name: 'Activity' })).toHaveAttribute(
      'aria-describedby',
      'field-help field-message',
    );
  });

  it('is a combobox that owns its list, and says so', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const input = screen.getByRole('combobox', { name: 'Activity' });
    expect(input).toHaveAttribute('aria-expanded', 'false');

    await user.click(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    // The list is the one the input names — a mismatch here is invisible on screen and total to a
    // screen reader.
    const listId = input.getAttribute('aria-controls');
    expect(screen.getByRole('listbox').id).toBe(listId);
  });

  it('points at the active option rather than focusing it, so typing continues', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('combobox', { name: 'Activity' });
    await user.click(input);

    const options = screen.getAllByRole('option');
    // Arrowing moves `aria-activedescendant` and leaves focus in the input. Both halves matter:
    // focus moving would take the caret out of the text being edited, and the attribute not
    // moving would leave a screen reader silent while the highlight travels.
    expect(input).toHaveAttribute('aria-activedescendant', options[0].id);
    await user.keyboard('{ArrowDown}');
    expect(input).toHaveAttribute('aria-activedescendant', options[1].id);
    expect(input).toHaveFocus();

    // It wraps, so a reader never has to arrow back through the whole list.
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(input).toHaveAttribute('aria-activedescendant', options[0].id);
  });

  it('chooses with Enter and echoes the label into the input', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Harness onValueChange={onValueChange} />);
    const input = screen.getByRole('combobox', { name: 'Activity' });

    await user.click(input);
    await user.keyboard('{ArrowDown}{Enter}');

    expect(onValueChange).toHaveBeenCalledWith('10.71');
    // The label, not the code: the control has to read as *chosen* rather than as a search box
    // that happened to fire something.
    expect(input).toHaveValue('Fabricarea pâinii');
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps Enter while its list is open, an answer in it or not, and gives it to the form once closed (task 316)', async () => {
    const submitted = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <form onSubmit={submitted}>
        <Harness options={[]} loading />
        <button type="submit">Save</button>
      </form>,
    );
    // Typed and entered at once, before anything has been found.
    await userEvent.type(screen.getByRole('combobox'), 'brut{Enter}');
    expect(submitted).not.toHaveBeenCalled();
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'true');

    await userEvent.keyboard('{Escape}{Enter}');
    expect(submitted).toHaveBeenCalledTimes(1);
  });

  it('marks the chosen option for assistive technology, not by colour alone (UX-102)', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('combobox', { name: 'Activity' });

    await user.click(input);
    await user.keyboard('{ArrowDown}{Enter}');
    await user.click(input);

    const chosen = screen.getByRole('option', { selected: true });
    expect(within(chosen).getByText('Fabricarea pâinii')).toBeInTheDocument();
  });

  it('tells "nothing typed yet" apart from "nothing matched"', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Harness options={[]} />);
    const input = screen.getByRole('combobox', { name: 'Activity' });

    await user.click(input);
    // A control that said "nothing matched" here would teach the reader their search is broken
    // before they have made one.
    expect(screen.getByText('Type to search')).toBeInTheDocument();

    await user.type(input, 'zzz');
    rerender(<Harness options={[]} />);
    expect(screen.getByText('Nothing matched')).toBeInTheDocument();
  });

  it('names the wait, since the spinner itself is decorative by contract', async () => {
    const user = userEvent.setup();
    render(<Harness loading />);
    await user.click(screen.getByRole('combobox', { name: 'Activity' }));

    // `Spinner`'s own docblock puts the name on the container; this is that container.
    expect(screen.getByRole('status')).toHaveTextContent('Searching');
  });

  it('closes on Escape without clearing what was typed', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('combobox', { name: 'Activity' });

    await user.type(input, 'brut');
    await user.keyboard('{Escape}');

    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('brut');
  });

  it('stays open when its own input is focused again, as React replays a focus it queued while hydrating', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('combobox', { name: 'Activity' });
    await user.type(input, 'brut');

    // What React does with a focus that landed before the page had hydrated: once it has, the event is dispatched
    // again, after the typing that opened the list — so a list that took it for focus leaving shut under the reader.
    fireEvent.focusIn(input);

    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('option')).toHaveLength(OPTIONS.length);
  });

  it('stays open when the reader clicks in the text they are editing', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole('combobox', { name: 'Activity' });
    await user.type(input, 'brut');

    await user.click(input);

    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes when focus or a press goes somewhere that is not its input', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Harness />
        <button type="button">Next</button>
        <p>Elsewhere</p>
      </>,
    );
    const input = screen.getByRole('combobox', { name: 'Activity' });

    await user.type(input, 'brut');
    fireEvent.focusIn(screen.getByRole('button', { name: 'Next' }));
    expect(input).toHaveAttribute('aria-expanded', 'false');

    await user.type(input, 'ar');
    expect(input).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByText('Elsewhere'));
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('lets the caller have the last word on what the box holds after a choice', async () => {
    const user = userEvent.setup();
    function Picker() {
      const [query, setQuery] = useState('');
      // A picker for a set: a choice is added elsewhere and the box is emptied for the next one.
      return (
        <Combobox label="Activity" value="" onValueChange={() => setQuery('')} query={query} onQueryChange={setQuery}
          options={OPTIONS} {...STRINGS} />
      );
    }
    render(<Picker />);
    const input = screen.getByRole('combobox', { name: 'Activity' });

    await user.type(input, 'brut');
    await user.keyboard('{Enter}');

    expect(input).toHaveValue('');
  });
});

/** The search form of the control (task 292): an address looked for, among matches drawn from outside the page. */
describe('Combobox as a search', () => {
  function Search({ initial = '', disabled = false }: { initial?: string; disabled?: boolean }) {
    const [query, setQuery] = useState(initial);
    return (
      <Combobox
        label="Address"
        guide="Type the street and the number."
        icon={<svg data-testid="magnifier" />}
        optionIcon={<svg data-testid="place" />}
        clearLabel="Clear the search"
        note="Not in the list? Put the pin yourself."
        value=""
        onValueChange={vi.fn()}
        query={query}
        onQueryChange={setQuery}
        options={OPTIONS}
        disabled={disabled}
        {...STRINGS}
      />
    );
  }

  it('leads with its icon where the chevron stood, since there is no list to open', () => {
    const { container, rerender } = render(<Harness />);
    expect(container.querySelector('.lucide-chevron-down')).not.toBeNull();

    rerender(<Search />);
    expect(container.querySelector('.lucide-chevron-down')).toBeNull();
    const box = screen.getByRole('combobox', { name: 'Address' }).parentElement;
    expect(box?.firstElementChild).toContainElement(screen.getByTestId('magnifier'));
  });

  it('says how to use it above the box, where the open list cannot cover it, and describes the box by it', () => {
    render(<Search />);
    const guide = screen.getByText('Type the street and the number.');
    const input = screen.getByRole('combobox', { name: 'Address' });
    expect(guide.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(input).toHaveAccessibleDescription('Type the street and the number.');
  });

  it('offers to clear the box only while it holds something, and keeps the reader in it', async () => {
    const user = userEvent.setup();
    render(<Search />);
    const input = screen.getByRole('combobox', { name: 'Address' });
    expect(screen.queryByRole('button', { name: 'Clear the search' })).toBeNull();

    await user.type(input, 'brut');
    await user.click(screen.getByRole('button', { name: 'Clear the search' }));

    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Clear the search' })).toBeNull();
  });

  it('offers no clearing on a box nobody may type in', () => {
    render(<Search initial="brut" disabled />);
    expect(screen.queryByRole('button', { name: 'Clear the search' })).toBeNull();
  });

  it('marks each option with the icon and leaves its name to the words', async () => {
    const user = userEvent.setup();
    render(<Search />);
    await user.click(screen.getByRole('combobox', { name: 'Address' }));
    expect(screen.getAllByTestId('place')).toHaveLength(OPTIONS.length);
    expect(screen.getByRole('option', { name: 'Fabricarea pâinii 10.71' })).toBeInTheDocument();
  });

  it('says its note beneath the matches, never as one of them', async () => {
    const user = userEvent.setup();
    render(<Search />);
    const input = screen.getByRole('combobox', { name: 'Address' });
    await user.click(input);

    const note = screen.getByText('Not in the list? Put the pin yourself.');
    expect(screen.getByRole('listbox')).not.toContainElement(note);
    // Heard with the box while the list is open, since the arrow keys pass over it.
    expect(input).toHaveAccessibleDescription(
      'Type the street and the number. Not in the list? Put the pin yourself.',
    );
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(input).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[0].id);
  });

  it('keeps the chosen option’s second line under the box, unless the box says it already (task 292)', () => {
    const drawn = (query: string) => (
      <Combobox label="Address" value="1" onValueChange={vi.fn()} query={query} onQueryChange={vi.fn()}
        options={[{ value: '1', label: 'Strada Gării 8', description: 'Orhei, Moldova' }]} {...STRINGS} />
    );
    const { rerender } = render(drawn('Strada Gării 8'));
    expect(screen.getByText('Orhei, Moldova')).toBeInTheDocument();
    rerender(drawn('Strada Gării 8, Orhei, Moldova'));
    expect(screen.queryByText('Orhei, Moldova')).not.toBeInTheDocument();
  });
});

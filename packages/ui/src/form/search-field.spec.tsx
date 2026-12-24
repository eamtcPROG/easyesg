import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SearchField } from './search-field';

describe('SearchField', () => {
  const search = (onSubmit: () => void) =>
    render(
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <SearchField label="Search by name" submitLabel="Search" name="q" />
      </form>,
    );

  it('searches from its glyph and from Enter, and never while typing', async () => {
    const onSubmit = vi.fn();
    search(onSubmit);

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search by name' }), 'lina');
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search by name' }), '{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });
});

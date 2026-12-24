import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DataTable, type DataTableColumn } from './data-table';
import { COLUMN_ALIGN, COLUMN_SIZE, TABLE_CAPTION } from './data-table-vocabulary';

/**
 * Column sizing and alignment (29 Sep 2026). What is asserted is what the table asks the browser
 * for — the header's width and the cells' classes — since jsdom lays nothing out; the result was
 * measured in a browser on S-13.
 */
interface Row {
  readonly id: string;
  readonly name: string;
  readonly count: number;
}

const ROWS: Row[] = [{ id: 'a', name: 'Brutăria', count: 2 }];

const table = (columns: DataTableColumn<Row, string>[]) =>
  render(<DataTable caption="Rows" columns={columns} rows={ROWS} rowKey={(row) => row.id} />);

const widths = () => screen.getAllByRole('columnheader').map((header) => header.style.inlineSize);

describe('DataTable sizing', () => {
  it('shares the width equally among fill columns and asks a fit column for its content alone', () => {
    table([
      { key: 'name', header: 'Name', size: COLUMN_SIZE.FILL, cell: (row) => row.name },
      { key: 'other', header: 'Other', size: COLUMN_SIZE.FILL, cell: (row) => row.name },
      { key: 'count', header: 'Count', size: COLUMN_SIZE.FIT, cell: (row) => row.count },
    ]);

    expect(widths()).toEqual(['50%', '50%', '1%']);
  });

  it('lets a wrapping column’s heading break, its cells in the same class for the narrower inset they share', () => {
    table([
      { key: 'name', header: 'Name', cell: (row) => row.name },
      { key: 'count', header: 'A long heading over a short count', size: COLUMN_SIZE.WRAP, cell: (row) => row.count },
    ]);

    const [name, count] = screen.getAllByRole('columnheader').map((header) => header.className);
    expect(count).not.toBe('');
    expect(count).not.toBe(name);
    expect(screen.getAllByRole('cell').map((cell) => cell.className)).toEqual([name, count]);
  });

  it('asks a snug column for its content alone, under a class of its own that lets it wrap where a fit one never does', () => {
    table([
      { key: 'name', header: 'Name', size: COLUMN_SIZE.FIT, cell: (row) => row.name },
      { key: 'count', header: 'Count', size: COLUMN_SIZE.SNUG, cell: (row) => row.count },
    ]);

    expect(widths()).toEqual(['1%', '1%']);
    const [fit, snug] = screen.getAllByRole('columnheader').map((header) => header.className);
    expect(snug).not.toBe('');
    expect(snug).not.toBe(fit);
  });

  it('asks nothing of a column given no size, so a table that does not opt in is unchanged', () => {
    table([
      { key: 'name', header: 'Name', cell: (row) => row.name },
      { key: 'count', header: 'Count', cell: (row) => row.count },
    ]);

    expect(widths()).toEqual(['', '']);
  });

  it('gives a centred column the same class on its header and its cells', () => {
    table([{ key: 'count', header: 'Count', align: COLUMN_ALIGN.CENTER, cell: (row) => row.count }]);

    const header = screen.getByRole('columnheader').className;
    expect(header).not.toBe('');
    expect(screen.getByRole('cell').className).toBe(header);
  });
});

describe('DataTable caption', () => {
  it('names the table whether it is drawn or only heard', () => {
    const columns: DataTableColumn<Row, string>[] = [{ key: 'name', header: 'Name', cell: (row) => row.name }];
    const { rerender } = render(<DataTable caption="Rows" columns={columns} rows={ROWS} rowKey={(row) => row.id} />);
    const drawn = screen.getByText('Rows').className;
    expect(screen.getByRole('table', { name: 'Rows' })).toBeInTheDocument();

    rerender(
      <DataTable
        caption="Rows"
        captionAs={TABLE_CAPTION.HEARD}
        columns={columns}
        rows={ROWS}
        rowKey={(row) => row.id}
      />,
    );
    expect(screen.getByRole('table', { name: 'Rows' })).toBeInTheDocument();
    expect(screen.getByText('Rows').className).not.toBe(drawn);
  });
});

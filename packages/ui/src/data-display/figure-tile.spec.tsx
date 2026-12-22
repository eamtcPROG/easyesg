import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FigureTile } from './figure-tile';
import { FIGURE_TREND } from './figure-tile-vocabulary';
import styles from './figure-tile.module.css';

const LAST_YEAR = { label: 'Last year', value: '34.92 t CO₂e', trend: FIGURE_TREND.UP, change: 'Up 111%' };

describe('FigureTile', () => {
  it('is named by its label, or by the question the caller already draws', () => {
    render(
      <>
        <FigureTile label="Filed" figure="4" />
        <div role="group" aria-label="Gross Scope 1">
          <FigureTile label={null} figure="73.52" unit="t CO₂e" />
        </div>
      </>,
    );
    expect(screen.getByRole('group', { name: 'Filed' })).toHaveTextContent('4');
    // Named by the question around it, so the tile is no second group by the same name.
    expect(screen.getByRole('group', { name: 'Gross Scope 1' })).toHaveTextContent('73.52 t CO₂e');
    expect(screen.getAllByRole('group')).toHaveLength(2);
  });

  it('draws the change in rust only while a check’s warning stands beneath it', () => {
    const { rerender } = render(<FigureTile label="Scope 1" figure="73.52" comparison={LAST_YEAR} />);
    expect(screen.getByText('Up 111%')).not.toHaveClass(styles.warned);

    rerender(<FigureTile label="Scope 1" figure="73.52" comparison={LAST_YEAR} warning="Check the figure." />);
    expect(screen.getByText('Up 111%')).toHaveClass(styles.warned);
    expect(screen.getByText('Check the figure.')).toBeInTheDocument();
  });

  it('says in words that there is no figure yet', () => {
    render(<FigureTile label="Scope 1" empty="Not worked out yet" />);
    expect(screen.getByRole('group', { name: 'Scope 1' })).toHaveTextContent('Scope 1Not worked out yet');
  });
});

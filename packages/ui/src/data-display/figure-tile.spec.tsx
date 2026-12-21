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
        <h3 id="scope-1">Gross Scope 1</h3>
        <FigureTile labelledBy="scope-1" figure="73.52" unit="t CO₂e" />
      </>,
    );
    expect(screen.getByRole('group', { name: 'Filed' })).toHaveTextContent('4');
    expect(screen.getByRole('group', { name: 'Gross Scope 1' })).toHaveTextContent('73.52 t CO₂e');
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

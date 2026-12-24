import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { VersionPinIndicator } from './version-pin-indicator';
import { VERSION_PIN_STANDING } from './version-pin-indicator-vocabulary';
import { VersionPins } from './version-pins';

/** Several pins of one record (task 288): a frame, so what is left to pin is that each keeps its own standing. */
describe('VersionPins', () => {
  it('keeps each pin its own number and its own standing', () => {
    render(
      <VersionPins>
        <VersionPinIndicator label="Taxonomy" version="2026-05-01" />
        <VersionPinIndicator
          label="Template"
          version="1.2.0"
          standing={VERSION_PIN_STANDING.SUPERSEDED}
          standingLabel="Superseded"
        />
      </VersionPins>,
    );

    expect(screen.getByText('2026-05-01').closest('[data-standing]')).not.toHaveAttribute('data-standing', 'superseded');
    expect(screen.getByText('1.2.0').closest('[data-standing]')).toHaveAttribute('data-standing', 'superseded');
    expect(screen.getAllByText('Superseded')).toHaveLength(1);
  });
});

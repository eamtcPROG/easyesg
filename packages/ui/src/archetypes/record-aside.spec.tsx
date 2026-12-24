import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RecordAside, RecordAsideSection } from './record-aside';

/** The side column (task 288): each fact a named region at the record's own heading level, its one act inside it. */
describe('RecordAside', () => {
  it('names a region per section, with the act inside the section it belongs to', () => {
    render(
      <RecordAside>
        <RecordAsideSection id="history" heading="Change history">
          <p>Every change is kept.</p>
        </RecordAsideSection>
        <RecordAsideSection id="archive" heading="Archived, never deleted" action={<button type="button">Archive</button>}>
          <p>Nothing is lost.</p>
        </RecordAsideSection>
      </RecordAside>,
    );

    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Change history',
      'Archived, never deleted',
    ]);
    expect(screen.getByRole('region', { name: 'Archived, never deleted' })).toContainElement(
      screen.getByRole('button', { name: 'Archive' }),
    );
  });
});

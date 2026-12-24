import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RecordCard } from './record-card';
import { RECORD_FOOT } from './record-foot-vocabulary';
import { RecordSection } from './record-shell';

/**
 * The card form's contract (28 Sep 2026): the Record's heading structure, kept; the way back, named; and where each
 * slot lands — the commit inside the surface, the side column outside it.
 */
const card = (props: Partial<Parameters<typeof RecordCard>[0]> = {}) =>
  render(
    <RecordCard title="Brutăria Lina SRL" {...props}>
      <RecordSection id="identity" heading="Identity">
        <p>body</p>
      </RecordSection>
      <RecordSection id="sites" heading="Sites">
        <p>body</p>
      </RecordSection>
    </RecordCard>,
  );

describe('RecordCard', () => {
  it('keeps the Record’s one page heading and a labelled region per section', () => {
    card();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Brutăria Lina SRL');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Identity', 'Sites']);
    expect(screen.getByRole('region', { name: 'Sites' })).toBeInTheDocument();
  });

  it('draws the way back before the title, and no link of its own without one', () => {
    const { unmount } = card();
    expect(screen.queryByRole('link')).toBeNull();
    unmount();

    card({ bar: <a href="/entities">Back to reporting entities</a> });
    const back = screen.getByRole('link', { name: 'Back to reporting entities' });
    expect(back.compareDocumentPosition(screen.getByRole('heading', { level: 1 })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('puts the state beside the title and out of its name', () => {
    card({ state: <span>Active</span> });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Brutăria Lina SRL$/u);
    expect(screen.getByText('Active')).toBeInTheDocument();
  });

  it('keeps its foot at rest unless it is asked to stay in view, and claims no foot it does not draw', () => {
    const surface = () => screen.getByRole('region', { name: 'Identity' }).parentElement?.parentElement;
    const { rerender } = card();
    expect(surface()).not.toHaveAttribute('data-foot');

    const actions = <button type="submit">Save</button>;
    rerender(
      <RecordCard title="Brutăria Lina SRL" actions={actions}>
        <RecordSection id="identity" heading="Identity">
          <p>body</p>
        </RecordSection>
      </RecordCard>,
    );
    expect(surface()).toHaveAttribute('data-foot', RECORD_FOOT.REST);

    rerender(
      <RecordCard title="Brutăria Lina SRL" actions={actions} foot={RECORD_FOOT.STICKY}>
        <RecordSection id="identity" heading="Identity">
          <p>body</p>
        </RecordSection>
      </RecordCard>,
    );
    expect(surface()).toHaveAttribute('data-foot', RECORD_FOOT.STICKY);
  });

  it('holds the commit inside the surface with the sections, and the side column outside it', () => {
    card({ actions: <button type="submit">Save</button>, aside: <p>Archive, never delete</p> });

    const sections = screen.getByRole('region', { name: 'Identity' }).parentElement;
    const save = screen.getByRole('button', { name: 'Save' });
    const aside = screen.getByText('Archive, never delete');
    expect(sections?.parentElement?.contains(save)).toBe(true);
    expect(sections?.parentElement?.contains(aside)).toBe(false);
  });

  it('answers the commit in its foot, and above the card once there is no foot', () => {
    const answer = <p>The period was not saved</p>;
    const surface = () => screen.getByRole('region', { name: 'Identity' }).parentElement?.parentElement;

    const { unmount } = card({ answer, actions: <button type="submit">Save</button> });
    const inFoot = screen.getByText('The period was not saved');
    expect(surface()?.contains(inFoot)).toBe(true);
    expect(inFoot.compareDocumentPosition(screen.getByRole('button', { name: 'Save' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    unmount();

    card({ answer });
    const above = screen.getByText('The period was not saved');
    expect(surface()?.contains(above)).toBe(false);
    expect(above.compareDocumentPosition(screen.getByRole('region', { name: 'Identity' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('says why the record is read-only above the card it explains', () => {
    card({ notice: <p>Period locked</p> });

    const notice = screen.getByText('Period locked');
    const identity = screen.getByRole('region', { name: 'Identity' });
    expect(identity.parentElement?.parentElement?.contains(notice)).toBe(false);
    expect(notice.compareDocumentPosition(identity) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

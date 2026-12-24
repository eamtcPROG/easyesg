import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SET_ACT } from '../../../tools/editing/set-acts';
import { SetFooter } from './set-footer';

vi.mock('use-intl', () => ({
  useTranslations: () => (key: string, values?: { readonly revision?: number }) =>
    values?.revision === undefined ? key : `${key} ${values.revision}`,
}));

const onAsk = vi.fn();
const names = (standing: { readonly unsaved: boolean; readonly drafted: boolean; readonly revertsTo: number | null }) => {
  render(
    <SetFooter
      changes=""
      consequence=""
      busy={false}
      publishes={8}
      canPublish
      onUndo={vi.fn()}
      onAsk={onAsk}
      onSave={vi.fn()}
      onPublish={vi.fn()}
      {...standing}
    />,
  );
  return screen.getAllByRole('button').map((button) => button.textContent);
};

/** What may be taken back, by what there is (task 295; NFR-85): a mistake in force is not made to wait for a draft. */
describe('the ways back at the foot of a set', () => {
  it('undoes what was typed before anything else is taken back', () => {
    expect(names({ unsaved: true, drafted: true, revertsTo: 6 })).toEqual(['acts.undo', 'acts.save', 'acts.publish 8']);
  });

  it('gives the draft up or takes the revision back, where there are both', async () => {
    expect(names({ unsaved: false, drafted: true, revertsTo: 6 })).toEqual(['acts.discard', 'acts.revert 6', 'acts.publish 8']);
    await userEvent.click(screen.getByRole('button', { name: 'acts.revert 6' }));
    await userEvent.click(screen.getByRole('button', { name: 'acts.discard' }));
    expect(onAsk.mock.calls).toEqual([[SET_ACT.REVERT], [SET_ACT.DISCARD]]);
  });

  it('takes the revision back with no draft, and offers nothing with none before it', () => {
    expect(names({ unsaved: false, drafted: false, revertsTo: 6 })).toEqual(['acts.revert 6', 'acts.publish 8']);
  });

  it('offers no way back where there is neither', () => {
    expect(names({ unsaved: false, drafted: false, revertsTo: null })).toEqual(['acts.publish 8']);
  });
});

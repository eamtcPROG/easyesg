import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { supportDraftSlot } from '@/client/support-draft/support-draft-store';
import { formats } from '@/i18n/formats';
import ro from '@/messages/ro.json';
import { ContactForm } from './contact-form';

/** The form's own renders, by the child it draws with nothing to compare on. */
const renders = vi.hoisted(() => ({ form: 0 }));
vi.mock('./draft-note', () => ({
  DraftNote: () => {
    renders.form += 1;
    return null;
  },
}));
vi.mock('../../actions/actions', () => ({ submitSupportRequestAction: vi.fn() }));
vi.mock('@/i18n/navigation', () => ({ Link: () => null }));

const SLOT = supportDraftSlot(null);
/** The browser's store: Node's own `localStorage` global answers `undefined` here and hides the document's. */
const held = new Map<string, string>();
const kept = (): Record<string, unknown> | null => {
  const stored = held.get(SLOT);
  return stored === undefined ? null : (JSON.parse(stored) as Record<string, unknown>);
};

const draw = () =>
  render(
    <NextIntlClientProvider locale="ro" messages={ro} formats={formats} timeZone="Europe/Chisinau">
      <ContactForm
        reader={null}
        locale="ro"
        address={null}
        reports={[]}
        preselected={{ report: '', module: '' }}
        browser={null}
        articles={[]}
        origin={null}
        startsGranting={false}
      />
    </NextIntlClientProvider>,
  );
const question = () => screen.getByLabelText(ro.help.contact.question.label);

/** S-34's draft, kept as the question is written (task 236) and beside the form rather than through it (task 276.3). */
describe('ContactForm', () => {
  beforeEach(() => {
    held.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => held.get(key) ?? null,
      setItem: (key: string, value: string) => held.set(key, value),
      removeItem: (key: string) => held.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('keeps every keystroke, and is not drawn again for any', async () => {
    draw();
    await userEvent.type(question(), 'C');
    renders.form = 0;

    await userEvent.type(question(), 'um ');
    expect(kept()).toMatchObject({ question: 'Cum ' });
    await userEvent.type(question(), 'export?');

    expect(kept()).toMatchObject({ question: 'Cum export?' });
    expect(renders.form).toBe(0);
  });

  it('reads back what was kept, and keeps nothing once the question is emptied', async () => {
    const first = draw();
    await userEvent.type(question(), 'Cum export?');
    first.unmount();

    draw();
    expect(question()).toHaveValue('Cum export?');
    await userEvent.clear(question());
    expect(kept()).toBeNull();
  });

  it('keeps nothing of a form nobody has written in', () => {
    draw();
    expect(kept()).toBeNull();
  });
});

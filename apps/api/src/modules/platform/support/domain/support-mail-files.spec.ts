import type { SupportAttachment } from '../models/support-attachment.model';
import { supportMailFiles } from './support-mail-files';

const file = (overrides: Partial<SupportAttachment>): SupportAttachment => ({
  id: 'a1',
  name: 'factura.pdf',
  kind: 'pdf',
  byteSize: 2048,
  verdict: 'clean',
  ...overrides,
});

/** Task 237: the rows both of a request's mails carry, the literals being the words' `select` values. */
describe('a request’s files as its mails word them (task 237)', () => {
  it('links a clean file in support’s mail, and never a refused or unchecked one', () => {
    const rows = supportMailFiles({
      attachments: [file({ id: 'a1' }), file({ id: 'a2', verdict: 'infected' }), file({ id: 'a3', verdict: 'unchecked' })],
      linkOf: (id) => `https://app/mail/attachment/${id}`,
    });
    expect(rows.map((row) => [row.state, row.link])).toEqual([
      ['clean', 'https://app/mail/attachment/a1'],
      ['infected', undefined],
      ['unchecked', undefined],
    ]);
  });

  it('links nothing in the sender’s copy', () => {
    expect(supportMailFiles({ attachments: [file({})] })).toEqual([
      { state: 'clean', name: 'factura.pdf', amount: 2, unit: 'kb' },
    ]);
  });
});

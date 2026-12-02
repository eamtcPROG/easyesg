import { attachmentDisposition } from './attachment-disposition';

/** Task 237: a file saved from support's link under the reader's own name. */
describe('a request’s file as support saves it (task 237)', () => {
  it('names it as the reader did, in UTF-8, with its accents folded for the fallback', () => {
    expect(attachmentDisposition({ name: 'Factură energie.pdf', extension: 'pdf' })).toBe(
      `attachment; filename="Factura energie.pdf"; filename*=UTF-8''Factur%C4%83%20energie.pdf`,
    );
  });

  it('falls back to a generic name where nothing readable is left, and replaces what no file system takes', () => {
    expect(attachmentDisposition({ name: 'Счёт.xlsx', extension: 'xlsx' })).toBe(
      `attachment; filename="attachment.xlsx"; filename*=UTF-8''%D0%A1%D1%87%D1%91%D1%82.xlsx`,
    );
    expect(attachmentDisposition({ name: 'a"b\\c.csv', extension: 'csv' })).toBe(
      `attachment; filename="a b c.csv"; filename*=UTF-8''a%20b%20c.csv`,
    );
  });
});

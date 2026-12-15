import { downloadDisposition } from './download-disposition';

describe('how a download is saved', () => {
  it('names a Romanian title in UTF-8 and folds its marks for the fallback', () => {
    expect(downloadDisposition({ key: 'data-checklist', title: 'Lista de verificare a datelor', extension: 'pdf' })).toBe(
      `attachment; filename="Lista de verificare a datelor.pdf"; filename*=UTF-8''Lista%20de%20verificare%20a%20datelor.pdf`,
    );
    expect(downloadDisposition({ key: 'k', title: 'Ce cere VSME, într-o pagină', extension: 'pdf' })).toContain(
      'filename="Ce cere VSME, intr-o pagina.pdf"',
    );
  });

  it('falls back to the key where the title keeps no ASCII letter', () => {
    const disposition = downloadDisposition({ key: 'energy-worksheet', title: 'Таблица энергии', extension: 'xlsx' });
    expect(disposition).toContain('filename="energy-worksheet.xlsx"');
    expect(disposition).toContain(`filename*=UTF-8''${encodeURIComponent('Таблица энергии.xlsx')}`);
  });

  it('keeps a character a saved name may not hold out of either name', () => {
    expect(downloadDisposition({ key: 'k', title: 'A/B: "C"', extension: 'pdf' })).toBe(
      `attachment; filename="A B C.pdf"; filename*=UTF-8''A%20B%20C.pdf`,
    );
  });
});

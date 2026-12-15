import { helpDownloadRefusal, readHelpDownload, sameHelpDownload } from './help-download';

const SHA = 'a'.repeat(64);

const pdf = (locale: string) => ({
  title: `Checklist ${locale}`,
  format: 'pdf',
  pages: 2,
  file: `checklist.${locale}.pdf`,
  sha256: SHA,
  bytes: 1200,
});

const download = (overrides: Record<string, unknown> = {}) => ({
  order: 1,
  locales: { ro: pdf('ro'), en: pdf('en'), ru: pdf('ru') },
  ...overrides,
});

const committed = () => SHA;

describe('a download, read', () => {
  it('reads every language’s file, a PDF with its pages', () => {
    const read = readHelpDownload(download());
    expect(read?.order).toBe(1);
    expect(read?.text.byLocale.en).toEqual({
      title: 'Checklist en',
      format: 'pdf',
      pages: 2,
      file: 'checklist.en.pdf',
      sha256: SHA,
      bytes: 1200,
    });
  });

  it('reads a spreadsheet with no pages, as null', () => {
    const sheet = (locale: string) => ({
      title: 'Worksheet',
      format: 'xlsx',
      file: `worksheet.${locale}.xlsx`,
      sha256: SHA,
      bytes: 9000,
    });
    const read = readHelpDownload(download({ locales: { ro: sheet('ro'), en: sheet('en'), ru: sheet('ru') } }));
    expect(read?.text.byLocale.ru?.pages).toBeNull();
  });

  it.each([
    ['a language missing', { locales: { ro: pdf('ro'), en: pdf('en') } }, 'carries no ru file'],
    ['a format outside the two', { locales: { ro: { ...pdf('ro'), format: 'docx' }, en: pdf('en'), ru: pdf('ru') } }, 'format'],
    ['a PDF with no pages', { locales: { ro: { ...pdf('ro'), pages: undefined }, en: pdf('en'), ru: pdf('ru') } }, 'pages'],
    [
      'a spreadsheet with pages',
      { locales: { ro: { ...pdf('ro'), format: 'xlsx', file: 'w.ro.xlsx' }, en: pdf('en'), ru: pdf('ru') } },
      'pages',
    ],
    ['a path for a file', { locales: { ro: { ...pdf('ro'), file: '../seed/x.pdf' }, en: pdf('en'), ru: pdf('ru') } }, 'file'],
    ['an extension not its format’s', { locales: { ro: { ...pdf('ro'), file: 'x.ro.xlsx' }, en: pdf('en'), ru: pdf('ru') } }, 'file'],
    ['a digest that is not one', { locales: { ro: { ...pdf('ro'), sha256: 'abc' }, en: pdf('en'), ru: pdf('ru') } }, 'sha256'],
    ['no bytes', { locales: { ro: { ...pdf('ro'), bytes: 0 }, en: pdf('en'), ru: pdf('ru') } }, 'bytes'],
    ['a title too long', { locales: { ro: { ...pdf('ro'), title: 'x'.repeat(121) }, en: pdf('en'), ru: pdf('ru') } }, '120'],
    ['an HTML tag in a title', { locales: { ro: { ...pdf('ro'), title: '<b>x</b>' }, en: pdf('en'), ru: pdf('ru') } }, 'HTML'],
    ['no order', { order: -1 }, 'order'],
  ])('refuses %s, whole', (_case, overrides, fault) => {
    const payload = download(overrides);
    expect(readHelpDownload(payload)).toBeNull();
    expect(helpDownloadRefusal({ payload, digestOf: committed })).toContain(fault);
  });

  it('admits a payload whose every file is committed with the digest it names', () => {
    expect(helpDownloadRefusal({ payload: download(), digestOf: committed })).toBeNull();
  });

  it('refuses a file the directory does not hold', () => {
    const refusal = helpDownloadRefusal({
      payload: download(),
      digestOf: ({ file }) => (file === 'checklist.en.pdf' ? null : SHA),
    });
    expect(refusal).toContain('checklist.en.pdf');
  });

  it('refuses a committed file whose bytes are not the ones named', () => {
    const refusal = helpDownloadRefusal({
      payload: download(),
      digestOf: ({ file }) => (file === 'checklist.ru.pdf' ? 'b'.repeat(64) : SHA),
    });
    expect(refusal).toContain('ru file');
  });

  it('reads a file the platform writes and stores itself, naming none, and judges it by the reader alone', () => {
    const stored = (locale: string) => ({ title: `Worksheet ${locale}`, format: 'xlsx', sha256: SHA, bytes: 9000 });
    const payload = download({ locales: { ro: stored('ro'), en: stored('en'), ru: stored('ru') } });
    expect(readHelpDownload(payload)?.text.byLocale.ro?.file).toBeNull();
    // `digestOf` answering nothing would refuse a committed file; a block naming none is never asked about.
    expect(helpDownloadRefusal({ payload, digestOf: () => null })).toBeNull();
  });
});

describe('two downloads, compared', () => {
  const read = (overrides: Record<string, unknown> = {}) => {
    const value = readHelpDownload(download(overrides));
    if (value === null) throw new Error('the fixture is not a download');
    return value;
  };

  it('are the same where every language says the same', () => {
    expect(sameHelpDownload({ held: read(), written: read() })).toBe(true);
  });

  it.each([
    ['another order', { order: 2 }],
    ['another digest in one language', { locales: { ro: pdf('ro'), en: { ...pdf('en'), sha256: 'b'.repeat(64) }, ru: pdf('ru') } }],
    ['another size', { locales: { ro: pdf('ro'), en: pdf('en'), ru: { ...pdf('ru'), bytes: 1201 } } }],
    ['another title', { locales: { ro: { ...pdf('ro'), title: 'Other' }, en: pdf('en'), ru: pdf('ru') } }],
    ['another file', { locales: { ro: { ...pdf('ro'), file: 'other.ro.pdf' }, en: pdf('en'), ru: pdf('ru') } }],
  ])('differ with %s', (_case, overrides) => {
    expect(sameHelpDownload({ held: read(), written: read(overrides) })).toBe(false);
  });
});

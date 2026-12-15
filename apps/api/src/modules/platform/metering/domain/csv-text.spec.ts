import { csvText } from './csv-text';

describe('csvText (task 69; 182/56; NFR-70)', () => {
  it('writes rows as CRLF lines, numbers bare and an absent value empty', () => {
    expect(csvText([['Metric', 'Value'], ['Exports', 12], ['Rate', null]])).toBe('Metric,Value\r\nExports,12\r\nRate,\r\n');
  });

  it('quotes a field holding a comma, a quote or a line break, doubling the quote', () => {
    expect(csvText([['a, b', 'say "hi"', 'one\ntwo']])).toBe('"a, b","say ""hi""","one\ntwo"\r\n');
  });

  it.each(['=SUM(A1)', '+1', '-1', '@cmd'])('neutralises a leading formula character in %s as text', (value) => {
    expect(csvText([[value]])).toBe(`"'${value}"\r\n`);
  });
});

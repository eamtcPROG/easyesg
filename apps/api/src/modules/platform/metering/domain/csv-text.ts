/**
 * Rows as RFC 4180 CSV (task 69; 182/56): every field quoted where it holds a comma, a quote, a line break or a leading
 * `=`, `+`, `-` or `@`, a quote doubled, lines ended `\r\n`. **A leading formula character is neutralised with an
 * apostrophe** (NFR-70's Excel destination, §9.7): a rule's or a legal form's words reach a stakeholder's spreadsheet,
 * and a field read as a formula there is an injection, so it is written as text.
 */
export function csvText(rows: readonly (readonly (string | number | null)[])[]): string {
  return rows.map((row) => row.map(field).join(',')).join('\r\n') + '\r\n';
}

const field = (value: string | number | null): string => {
  if (value === null) return '';
  if (typeof value === 'number') return String(value);
  const text = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) || text !== value ? `"${text.replaceAll('"', '""')}"` : text;
};

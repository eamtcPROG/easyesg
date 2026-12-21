import { describe, expect, it, vi } from 'vitest';
import type { MemberExport } from '@easyesg/contracts';
import { memberExportText, saveMemberExport } from './save-member-export';

const MADE: Pick<MemberExport, 'fileName' | 'file'> = {
  fileName: 'easyesg-SR-000198.json',
  file: {
    generatedAt: '2026-12-14T10:32:17.000Z',
    language: 'ro',
    profile: {
      email: 'ana@exemplu.md',
      givenName: 'Ana',
      familyName: 'Țurcanu',
      jobTitle: null,
      phone: null,
      interfaceLanguage: 'ro',
      messageLanguage: 'ro',
      exportLanguage: 'ro',
    appearance: 'Automat, ca dispozitivul',
      registeredAt: '2026-09-01T07:00:00.000Z',
      emailConfirmedAt: null,
    },
    memberships: [],
    changes: [],
  },
};

describe('saving a member’s export (task 198)', () => {
  it('is the file the api made, indented and unchanged', () => {
    const text = memberExportText(MADE);
    expect(JSON.parse(text)).toEqual(MADE.file);
    expect(text.split('\n')[1]).toBe('  "generatedAt": "2026-12-14T10:32:17.000Z",');
    expect(text).toContain('Țurcanu');
  });

  it('is handed to the browser as JSON under the name the api gave it', () => {
    const save = vi.fn<(file: { readonly blob: Blob; readonly name: string }) => void>();
    saveMemberExport(MADE, save);
    const [[{ blob, name }]] = save.mock.calls;
    expect(name).toBe('easyesg-SR-000198.json');
    expect(blob.type).toBe('application/json');
    expect(blob.size).toBe(new TextEncoder().encode(memberExportText(MADE)).length);
  });
});

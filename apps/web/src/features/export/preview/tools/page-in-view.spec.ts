import { describe, expect, it } from 'vitest';
import { pageInView } from './page-in-view';

describe('the page the list marks (task 291)', () => {
  const frame = { frameHeight: 900, atEnd: false };

  it('is the page across the reading line, while nothing was opened from the list', () => {
    expect(pageInView({ ...frame, crossing: 'B3', opened: null })).toBe('B3');
  });

  it('is the page opened while it stands where it landed, though a short one lets the next across the line', () => {
    expect(pageInView({ ...frame, crossing: 'B6', opened: { id: 'B5', top: -0.4 } })).toBe('B5');
  });

  it('is the page opened at the document’s end, which cannot be scrolled up to the line', () => {
    expect(pageInView({ frameHeight: 900, atEnd: true, crossing: 'C9', opened: { id: 'provenance', top: 640 } })).toBe('provenance');
    expect(pageInView({ ...frame, crossing: 'C9', opened: { id: 'provenance', top: 640 } })).toBe('C9');
  });

  it('is the page across the line again once the reader has scrolled away from the one opened', () => {
    expect(pageInView({ ...frame, crossing: 'B7', opened: { id: 'B5', top: -1400 } })).toBe('B7');
    expect(pageInView({ ...frame, crossing: 'B2', opened: { id: 'B5', top: 2100 } })).toBe('B2');
  });
});

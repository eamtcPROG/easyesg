import { describe, expect, it } from 'vitest';
import { NOTIFICATION_CATEGORY } from '@easyesg/contracts';
import ro from '@/messages/ro.json';
import { CATEGORY_LINE, categoryLine } from './category-lines';

/** Which sentence stands under a category's name on S-27, and that every one of them is written. */
describe('categoryLine', () => {
  it('names the line of a category a reader may switch off, and none for one it has no words for', () => {
    expect(categoryLine(NOTIFICATION_CATEGORY.REPORT_DEADLINE)).toBe('report_deadline');
    expect(categoryLine(NOTIFICATION_CATEGORY.PASSWORD_RESET)).toBeNull();
  });

  it('has a sentence for every line, and no sentence nothing draws', () => {
    expect(Object.keys(ro.profile.notifications.about).sort()).toEqual(Object.values(CATEGORY_LINE).toSorted());
  });
});

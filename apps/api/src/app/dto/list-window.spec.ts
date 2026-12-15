import { RequestListDto } from './request-list.dto';
import { listWindowOf, pageCountOf } from './list-window';

describe('listWindowOf and pageCountOf (task 54.2)', () => {
  it('reads the page and its size as a window', () => {
    const list = new RequestListDto();
    list.page = 3;
    list.onpage = 10;
    expect(listWindowOf(list)).toEqual({ skip: 20, take: 10 });
  });

  it('falls back to the default page where the size is unbounded', () => {
    const list = new RequestListDto();
    list.onpage = -1;
    expect(listWindowOf(list)).toEqual({ skip: 0, take: 25 });
  });

  it('counts at least one page, and a partial last page as a page', () => {
    expect(pageCountOf({ total: 0, take: 25 })).toBe(1);
    expect(pageCountOf({ total: 25, take: 25 })).toBe(1);
    expect(pageCountOf({ total: 26, take: 25 })).toBe(2);
  });
});

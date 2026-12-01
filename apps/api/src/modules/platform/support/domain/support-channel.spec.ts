import { readSupportChannel, supportChannelRefusal } from './support-channel';

const seeded = {
  address: 'ajutor@easyesg.md',
  workingDays: [1, 2, 3, 4, 5],
  opensAt: '09:00',
  closesAt: '18:00',
  holidays: ['2026-01-01', '2026-04-12'],
  replyWithinHours: 9,
};

describe('the support channel (FR-212; tasks 77, 228)', () => {
  it('reads the address, trimmed, and the promise whole', () => {
    expect(readSupportChannel({ ...seeded, address: ' ajutor@easyesg.md ' })).toEqual(seeded);
    expect(supportChannelRefusal(seeded)).toBeNull();
  });

  it('admits a channel with no holidays listed', () => {
    expect(supportChannelRefusal({ ...seeded, holidays: [] })).toBeNull();
  });

  it.each([
    ['no object', null, 'a support channel is an object'],
    ['a list', [seeded], 'a support channel is an object'],
    ['no address', { ...seeded, address: 'ajutor' }, 'a support channel names one email address'],
    ['an empty address', { ...seeded, address: '' }, 'a support channel names one email address'],
    ['the task-77 shape, the address alone', { address: 'ajutor@easyesg.md' }, 'workingDays lists ISO weekdays'],
    ['no working day', { ...seeded, workingDays: [] }, 'workingDays lists ISO weekdays'],
    ['a weekday of 0', { ...seeded, workingDays: [0, 1] }, 'workingDays lists ISO weekdays'],
    ['a weekday of 8', { ...seeded, workingDays: [1, 8] }, 'workingDays lists ISO weekdays'],
    ['a weekday as a name', { ...seeded, workingDays: ['mon'] }, 'workingDays lists ISO weekdays'],
    ['a weekday twice', { ...seeded, workingDays: [1, 1, 2] }, 'workingDays lists each weekday once'],
    ['weekdays out of order', { ...seeded, workingDays: [5, 1] }, 'workingDays lists each weekday once'],
    ['a twelve-hour time', { ...seeded, opensAt: '9:00' }, 'opensAt and closesAt are each a 24-hour HH:MM'],
    ['an hour past the day', { ...seeded, closesAt: '24:00' }, 'opensAt and closesAt are each a 24-hour HH:MM'],
    ['closing before opening', { ...seeded, opensAt: '18:00', closesAt: '09:00' }, 'opensAt comes before closesAt'],
    ['closing as it opens', { ...seeded, closesAt: '09:00' }, 'opensAt comes before closesAt'],
    ['a holiday that is no day', { ...seeded, holidays: ['2026-02-30'] }, 'holidays lists calendar days'],
    ['a holiday as an instant', { ...seeded, holidays: ['2026-01-01T00:00:00Z'] }, 'holidays lists calendar days'],
    ['a holiday twice', { ...seeded, holidays: ['2026-01-01', '2026-01-01'] }, 'holidays lists each day once'],
    ['no reply-within', { ...seeded, replyWithinHours: undefined }, 'replyWithinHours is a whole number'],
    ['a reply-within of none', { ...seeded, replyWithinHours: 0 }, 'replyWithinHours is a whole number'],
    ['a fractional reply-within', { ...seeded, replyWithinHours: 4.5 }, 'replyWithinHours is a whole number'],
    ['a reply-within past the bound', { ...seeded, replyWithinHours: 401 }, 'replyWithinHours is a whole number'],
  ])('refuses %s', (_case, payload, refusal) => {
    expect(supportChannelRefusal(payload)).toContain(refusal);
    expect(readSupportChannel(payload)).toBeNull();
  });

  it('admits the bound itself', () => {
    expect(supportChannelRefusal({ ...seeded, replyWithinHours: 400 })).toBeNull();
  });
});

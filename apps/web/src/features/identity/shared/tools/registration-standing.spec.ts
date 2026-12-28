import { describe, expect, it } from 'vitest';
import { readRegistrationStanding } from './registration-standing';

/** What S-02's waiting page is told, read back rather than cast (task 308). */
describe('readRegistrationStanding', () => {
  it('reads each standing, and a sign-in’s destination with it', () => {
    expect(readRegistrationStanding({ status: 'waiting' })).toEqual({ status: 'waiting' });
    expect(readRegistrationStanding({ status: 'none' })).toEqual({ status: 'none' });
    expect(readRegistrationStanding({ status: 'signed-in', href: '/create-organization', locale: 'en' })).toEqual({
      status: 'signed-in',
      href: '/create-organization',
      locale: 'en',
    });
  });

  it('keeps the page’s own language where the destination names none, or one the product does not speak', () => {
    expect(readRegistrationStanding({ status: 'signed-in', href: '/home' })).toEqual({
      status: 'signed-in',
      href: '/home',
      locale: undefined,
    });
    expect(readRegistrationStanding({ status: 'signed-in', href: '/home', locale: 'fr' })).toMatchObject({
      locale: undefined,
    });
  });

  it.each([
    ['nothing', null],
    ['an unknown word', { status: 'perhaps' }],
    ['a sign-in with nowhere to go', { status: 'signed-in' }],
    ['a destination that is not this site’s', { status: 'signed-in', href: 'https://example.com' }],
    ['a destination on another host', { status: 'signed-in', href: '//example.com' }],
  ])('reads %s as no answer', (_label, body) => {
    expect(readRegistrationStanding(body)).toBeNull();
  });
});

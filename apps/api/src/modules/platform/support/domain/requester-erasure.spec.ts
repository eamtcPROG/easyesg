import { PERSONAL_DATA_CATEGORY } from '../models/data-subject-request.model';
import type { RequesterHoldings, RequesterOrganization } from '../models/requester-erasure.model';
import { erasurePlan } from './requester-erasure';

const {
  PROFILE, MEMBERSHIPS, SESSIONS, PREFERENCES, NOTIFICATIONS, CONSENTS, SUPPORT_REQUESTS, REPORT_CONTENT, CHANGE_HISTORY,
} = PERSONAL_DATA_CATEGORY;

const holding = (over: Partial<RequesterHoldings> = {}): RequesterHoldings => ({
  sentSignedIn: true,
  hasAccount: true,
  organizations: [],
  invited: false,
  notified: false,
  kept: [],
  ...over,
});

const organization = (over: Partial<RequesterOrganization> = {}): RequesterOrganization => ({
  name: 'Alfa SRL',
  administered: true,
  hasOtherMembers: true,
  hasOtherAdministrators: false,
  ...over,
});

describe('what erasing a requester does (task 197)', () => {
  it('takes everything an account has, and keeps what names the person elsewhere, the request always among it', () => {
    const plan = erasurePlan(holding({ kept: [CHANGE_HISTORY, REPORT_CONTENT] }));
    expect(plan.erases).toEqual([PROFILE, MEMBERSHIPS, SESSIONS, PREFERENCES, NOTIFICATIONS, CONSENTS]);
    expect(plan.keeps).toEqual([SUPPORT_REQUESTS, REPORT_CONTENT, CHANGE_HISTORY]);
  });

  it.each([
    [{ invited: false, notified: false }, []],
    [{ invited: true, notified: false }, [MEMBERSHIPS]],
    [{ invited: false, notified: true }, [NOTIFICATIONS]],
    [{ invited: true, notified: true }, [MEMBERSHIPS, NOTIFICATIONS]],
  ])('with no account, takes only what names the address: %j', (found, erases) => {
    expect(erasurePlan(holding({ hasAccount: false, ...found }))).toMatchObject({ erases, keeps: [SUPPORT_REQUESTS] });
  });

  it.each([
    ['is its only administrator and others are members', {}, ['Alfa SRL'], []],
    ['is one of its administrators', { hasOtherAdministrators: true }, [], []],
    ['is its only member', { hasOtherMembers: false }, [], ['Alfa SRL']],
    ['is a member who does not administer it', { administered: false }, [], []],
    ['is the only member left, and does not administer it', { administered: false, hasOtherMembers: false }, [], ['Alfa SRL']],
  ])('where the person %s', (_label, over, heldBackBy, leavesEmpty) => {
    expect(erasurePlan(holding({ organizations: [organization(over)] }))).toMatchObject({ heldBackBy, leavesEmpty });
  });

  it('names every organization that holds it back', () => {
    const organizations = [organization(), organization({ name: 'Beta SRL' }), organization({ name: 'Gama SRL', administered: false })];
    expect(erasurePlan(holding({ organizations })).heldBackBy).toEqual(['Alfa SRL', 'Beta SRL']);
  });
});

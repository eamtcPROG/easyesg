import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { INVITATION_STANDING } from '@easyesg/contracts';
import { MAIN_CONTENT_ID } from '@easyesg/ui';
import { render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CalculatorNotPermitted } from '@/features/calculator/components/states/calculator-not-permitted';
import { CalculatorUnreachable } from '@/features/calculator/components/states/calculator-unreachable';
import { ExportsNotPermitted } from '@/features/export/exports/components/states/exports-not-permitted';
import { ExportsRefused } from '@/features/export/exports/components/states/exports-refused';
import { ExportsUnreachable } from '@/features/export/exports/components/states/exports-unreachable';
import { PreviewNotPermitted } from '@/features/export/preview/components/states/preview-not-permitted';
import { PreviewUnreachable } from '@/features/export/preview/components/states/preview-unreachable';
import { Unusable } from '@/features/identity/invitation/components/states/unusable';
import { INVITATION_REMEDY } from '@/features/identity/invitation/tools/invitation';
import { OrganizationUnavailableSection } from '@/features/identity/unavailable/components/organization-unavailable-section';
import { RecordLoading } from '@/features/organization/access/components/states/record-loading';
import { RecordNotRunning } from '@/features/organization/access/components/states/record-not-running';
import { ACCESS_TAB } from '@/features/organization/access/tools/access-tabs';
import { ProfileUnreachable } from '@/features/profile/components/states/profile-unreachable';
import { ArticleUnavailable } from '@/features/public/help/article/components/states/article-unavailable';
import { MigrationDecided } from '@/features/report-migration/components/states/migration-decided';
import { MigrationNotPermitted } from '@/features/report-migration/components/states/migration-not-permitted';
import { MigrationNothingToDecide } from '@/features/report-migration/components/states/migration-nothing-to-decide';
import { MigrationUnreachable } from '@/features/report-migration/components/states/migration-unreachable';
import { DECISION } from '@/features/report-migration/tools/migration-decision';
import { StepNotPermitted } from '@/features/wizard/components/states/step-not-permitted';
import { StepUnreachable } from '@/features/wizard/components/states/step-unreachable';
import { formats } from '@/i18n/formats';
import ro from '@/messages/ro.json';

/**
 * UX-99 on the states that are a whole screen: each is drawn where the screen's own shell or form would have brought
 * the page's `<h1>` — and, outside the layouts that bring one, its `<main>` — so the state brings them.
 * Without the heading a reader moving by headings finds nothing; without the landmark the skip link leads nowhere.
 *
 * **A unit spec because most of these need the api gone**, which no browser journey can arrange beneath the suite that
 * runs beside it. Those a journey can reach are also `e2e/web/global-tier.spec.ts`'s, by keyboard — and so are S-13's,
 * S-14's and S-15's, whose heading their section draws above the state.
 *
 * **Which states these are is read from the sources** (task 298): a component drawing one of the patterns that bring the
 * heading, or a state drawing a heading of its own, is imported here or named with where it is held.
 *
 * **In `src/test/`** because its subject is no one feature.
 */
vi.mock('next-intl/server', async () => {
  const { createTranslator } = await import('next-intl');
  const messages = (await import('@/messages/ro.json')).default;
  return {
    getTranslations: (namespace: never) => Promise.resolve(createTranslator({ locale: 'ro', messages, namespace })),
  };
});
vi.mock('@/i18n/navigation', () => ({
  redirect: vi.fn(),
  getPathname: ({ href }: { href: string }) => href,
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock('@/server/session/post-sign-in', () => ({
  destinationForHeldSession: () => Promise.resolve({ href: '/organization-unavailable' }),
}));

type State = readonly [
  name: string,
  draw: () => ReactElement | Promise<ReactElement>,
  words: { readonly heading: string; readonly says: string },
];

const { access, wizard, calculator, preview, exports, reports } = ro.organization;
const { migration } = reports;
const { expired } = ro.identity.invitation.standing;
const words = (heading: string, says: string) => ({ heading, says });
const MOVE = {
  entityName: 'Brutăria Lina SRL',
  fiscalYear: '2026',
  from: '2026-05-01',
  to: '2027-01-01',
  date: '2 decembrie 2026',
};

/** Drawn where nothing above brings a landmark either. */
const WITH_MAIN: readonly State[] = [
  ['S-07 refused', StepNotPermitted, words(wizard.title, wizard.forbidden.title)],
  ['S-07 unreachable', StepUnreachable, words(wizard.title, wizard.unreachable.title)],
  ['S-09 refused', CalculatorNotPermitted, words(calculator.title, calculator.forbidden.title)],
  ['S-09 unreachable', CalculatorUnreachable, words(calculator.title, calculator.unreachable.title)],
  ['S-10 refused', PreviewNotPermitted, words(preview.title, preview.forbidden.title)],
  ['S-10 unreachable', PreviewUnreachable, words(preview.title, preview.unreachable.title)],
  ['S-11 refused', ExportsNotPermitted, words(exports.title, exports.forbidden.title)],
  ['S-11 unreachable', ExportsUnreachable, words(exports.title, exports.unreachable.title)],
  ['S-49 refused', MigrationNotPermitted, words(migration.title, migration.permission.title)],
  ['S-49 unreachable', MigrationUnreachable, words(migration.title, migration.unreachable.title)],
  // Two whose only name is what happened, so the message is the heading, as a 404's is.
  ['S-33 unreachable', ArticleUnavailable, words(ro.help.article.unavailable.title, ro.help.article.unavailable.body)],
  [
    'S-35',
    () => OrganizationUnavailableSection({ locale: 'ro' }),
    words(ro.identity.organizationUnavailable.title, ro.identity.organizationUnavailable.body),
  ],
];

/** Drawn inside a frame or a layout that brings the landmark. */
const IN_A_FRAME: readonly State[] = [
  ['S-11 for a view-only member', () => ExportsRefused({ reportId: 'r1' }), words(exports.title, exports.refused.title)],
  [
    'S-49 with nothing to decide',
    () => <MigrationNothingToDecide reportId="r1" />,
    words(migration.title, migration.outcome.nothing.title),
  ],
  [
    'S-49 once the version is kept',
    () => <MigrationDecided decision={DECISION.KEEP} reportId="r1" words={MOVE} />,
    words(migration.title, migration.outcome.kept.title),
  ],
  [
    'S-49 once the report is put back',
    () => <MigrationDecided decision={DECISION.PUT_BACK} reportId="r1" words={MOVE} />,
    words(migration.title, migration.outcome.putBack.title),
  ],
  [
    'S-03 past its days',
    () => Unusable({ standing: INVITATION_STANDING.EXPIRED, remedy: { kind: INVITATION_REMEDY.SIGN_IN, href: '/sign-in' } }),
    words(expired.title, expired.body),
  ],
  [
    'S-16, a firm’s page with nothing running',
    () => RecordNotRunning({ tab: ACCESS_TAB.ADVISORS, answer: null }),
    words(access.record.advisors.title, access.record.advisors.notRunning),
  ],
  [
    'S-16, a monitor’s page while it is read',
    () => RecordLoading({ tab: ACCESS_TAB.MONITORING }),
    words(access.record.monitoring.title, access.record.loading),
  ],
  ['S-27 unreachable', ProfileUnreachable, words(ro.profile.title, ro.profile.unreachable.title)],
];

const show = async (draw: State[1]) =>
  render(
    <NextIntlClientProvider locale="ro" messages={ro} formats={formats} timeZone="Europe/Chisinau">
      {await draw()}
    </NextIntlClientProvider>,
  );

const SRC = join(import.meta.dirname, '..');

/** The patterns that bring the page's heading, and the heading a state may draw itself. */
const PATTERN = /<(?:StandInScreen|DeadEnd|AddressNotice)\b/u;
const OWN_HEADING = /<(?:h1|[A-Z]\w*Heading)\b/u;

/** The states held somewhere other than here, with where — and a part of a state, which the states it is in hold. */
const HELD_ELSEWHERE: Readonly<Record<string, string>> = {
  'features/report-migration/components/states/migration-heading':
    'no state but the heading of two: S-49 with nothing to decide and S-49 decided, both drawn here',
  'shared/not-yet-available': 'its way back asks for the session: `e2e/web/address-states.spec.ts` opens it',
};

/** Every component that stands in for a whole screen, by its path under `src/`. */
const standIns = (): string[] =>
  ['features', 'shared']
    .flatMap((root) => readdirSync(join(SRC, root), { recursive: true, encoding: 'utf8' }).map((path) => `${root}/${path}`))
    .filter((path) => path.endsWith('.tsx') && !path.endsWith('.spec.tsx'))
    .filter((path) => {
      const source = readFileSync(join(SRC, path), 'utf8');
      return PATTERN.test(source) || (path.includes('/states/') && OWN_HEADING.test(source));
    })
    .map((path) => path.slice(0, -'.tsx'.length));

/** The components this spec imports: an import nothing draws is a lint error, so each is drawn above. */
const drawnHere = (): string[] =>
  [...readFileSync(import.meta.filename, 'utf8').matchAll(/from '@\/(features\/[^']+\/components\/[^']+)'/gu)].map(
    ([, path]) => path,
  );

describe('a state that is the whole screen', () => {
  it('is drawn here, or held somewhere this says', () => {
    expect(standIns().toSorted()).toEqual([...drawnHere(), ...Object.keys(HELD_ELSEWHERE)].toSorted());
  });

  it.each([...WITH_MAIN, ...IN_A_FRAME])('%s has the page’s one heading, over what it says', async (_, draw, said) => {
    await show(draw);

    expect(screen.getAllByRole('heading', { level: 1 }).map((heading) => heading.textContent)).toEqual([said.heading]);
    expect(screen.getByText(said.says)).toBeInTheDocument();
  });

  it.each(WITH_MAIN)('%s is inside the one main the skip link leads to', async (_, draw, said) => {
    await show(draw);

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', MAIN_CONTENT_ID);
    expect(main).toHaveAttribute('tabindex', '-1');
    expect(within(main).getByText(said.says)).toBeInTheDocument();
  });
});

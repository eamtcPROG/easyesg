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
import { OrganizationUnavailableSection } from '@/features/identity/unavailable/components/organization-unavailable-section';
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

const { wizard, calculator, preview, exports, reports } = ro.organization;
const { migration } = reports;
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
  ['S-27 unreachable', ProfileUnreachable, words(ro.profile.title, ro.profile.unreachable.title)],
];

const show = async (draw: State[1]) =>
  render(
    <NextIntlClientProvider locale="ro" messages={ro} formats={formats} timeZone="Europe/Chisinau">
      {await draw()}
    </NextIntlClientProvider>,
  );

describe('a state that is the whole screen', () => {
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

import { MAIN_CONTENT_ID } from '@easyesg/ui';
import { render, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CalculatorNotPermitted } from '@/features/calculator/components/states/calculator-not-permitted';
import { CalculatorUnreachable } from '@/features/calculator/components/states/calculator-unreachable';
import { ExportsNotPermitted } from '@/features/export/exports/components/states/exports-not-permitted';
import { ExportsUnreachable } from '@/features/export/exports/components/states/exports-unreachable';
import { PreviewNotPermitted } from '@/features/export/preview/components/states/preview-not-permitted';
import { PreviewUnreachable } from '@/features/export/preview/components/states/preview-unreachable';
import { MigrationNotPermitted } from '@/features/report-migration/components/states/migration-not-permitted';
import { MigrationUnreachable } from '@/features/report-migration/components/states/migration-unreachable';
import { StepNotPermitted } from '@/features/wizard/components/states/step-not-permitted';
import { StepUnreachable } from '@/features/wizard/components/states/step-unreachable';

/**
 * UX-99 on the report screens that could not be drawn. The `(wizard)` routes have no layout that brings a `<main>` —
 * each screen's own shell does — so an arm that stands in place of the shell has to bring it, or the page has none and
 * the skip link leads nowhere.
 *
 * **The failed reads are why this is a unit spec**: no browser journey can stop the api beneath the suite that runs
 * beside it. The refused half is also `e2e/web/global-tier.spec.ts`'s, by keyboard.
 *
 * **In `src/test/`** because its subject is no one feature: the five screens are four features'.
 */
vi.mock('next-intl/server', () => ({ getTranslations: () => Promise.resolve((key: string) => key) }));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

const ARMS: readonly (readonly [string, () => Promise<ReactElement>])[] = [
  ['S-07 refused', StepNotPermitted],
  ['S-07 unreachable', StepUnreachable],
  ['S-09 refused', CalculatorNotPermitted],
  ['S-09 unreachable', CalculatorUnreachable],
  ['S-10 refused', PreviewNotPermitted],
  ['S-10 unreachable', PreviewUnreachable],
  ['S-11 refused', ExportsNotPermitted],
  ['S-11 unreachable', ExportsUnreachable],
  ['S-49 refused', MigrationNotPermitted],
  ['S-49 unreachable', MigrationUnreachable],
];

describe('a report screen that could not be drawn', () => {
  it.each(ARMS)('%s says so inside the one main the skip link leads to', async (_, arm) => {
    render(await arm());

    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', MAIN_CONTENT_ID);
    expect(main).toHaveAttribute('tabindex', '-1');
    expect(within(main).getByRole('alert')).toHaveTextContent('title');
  });
});

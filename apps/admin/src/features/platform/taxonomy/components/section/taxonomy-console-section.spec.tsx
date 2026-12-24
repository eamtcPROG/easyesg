import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { TaxonomyConsole } from '@easyesg/contracts';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { TAXONOMY_VIEW, type TaxonomyView } from '../../tools/taxonomy-search';
import { TaxonomyConsoleSection } from './taxonomy-console-section';

/**
 * A-04 between a write's answer and the reads behind it (task 278.2; `architecture.md` §12.5.6's task-278 row (2)). The
 * api client is the seam and the queries are the product's own, so what a write reads again is counted rather than
 * stated, and **every read after a write is held** until the case lets it go.
 *
 * A write stays busy until the console read lands and for nothing else: that read brings the revision the next press
 * must carry. A run's start waits for no read at all.
 *
 * **What a write changes on another view is read when that view is next opened** (task 294): only the open view is
 * mounted. The cache here keeps an answer until something says it is old, so what is read again is what a write said so
 * about, and not what a view reads each time it opens.
 */
const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), navigate: vi.fn() }));

vi.mock('~/realm/api/api-client', () => ({ api: { get: mocks.get, post: mocks.post, put: mocks.put } }));
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  useLocation: () => ({ href: '/taxonomy' }),
  useNavigate: () => mocks.navigate,
  Link: ({ children }: { readonly children: ReactNode }) => <span>{children}</span>,
}));
vi.mock('~/shared/console-link', () => ({
  ConsoleLink: ({ href, children, ...rest }: { readonly href: string; readonly children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

/** jsdom implements none of these, and Radix Select calls them while opening (`form-select.spec.tsx`'s stubs). */
beforeAll(() => {
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

const FROM = '2026-02-01';
const TO = '2026-05-01';
const NEWER = '2027-01-01';
const CONSOLE = '/admin/taxonomy';
const EXPOSURE = '/admin/taxonomy/exposure';
const PROPOSAL = `/admin/taxonomy/mappings/${FROM}/${TO}/proposal`;
const LABELS = `/admin/taxonomy/label-diff/${FROM}/${TO}?locale=ro`;
const RUNS = '/admin/taxonomy/migration-runs';
const PREVIEW = '/admin/taxonomy/migration-runs/preview';

const consoleAt = (revision: number, over: Partial<TaxonomyConsole> = {}): TaxonomyConsole => ({
  versions: [
    { version: FROM, templateVersions: ['1.2.0'] },
    { version: TO, templateVersions: ['1.3.0'] },
  ],
  candidates: [NEWER],
  adoption: [{ version: FROM, templateVersion: '1.2.0', validFrom: '2026-01-01', validTo: null, revision }],
  mappings: [{ from: FROM, to: TO, determination: 'compatible', fields: [], revision }],
  ...over,
});

const ok = (value: unknown) => ({ status: 'ok', value, messages: [] });

const OPENING: Readonly<Record<string, unknown>> = {
  [CONSOLE]: consoleAt(4),
  [EXPOSURE]: { newest: TO, versions: [], organizations: [] },
  [PROPOSAL]: { from: FROM, to: TO, determination: 'compatible', fields: [] },
  [LABELS]: { from: FROM, to: TO, locale: 'ro', official: true, entries: [] },
  [RUNS]: { runs: [] },
};

/** What each view asks for as it opens over an empty cache, the exposure read on request beside the runs'. */
const READS: Readonly<Record<TaxonomyView, readonly string[]>> = {
  [TAXONOMY_VIEW.VERSIONS]: [CONSOLE],
  [TAXONOMY_VIEW.MAPPING]: [CONSOLE, LABELS, PROPOSAL],
  [TAXONOMY_VIEW.RUNS]: [CONSOLE, EXPOSURE, RUNS],
};

/** The reads asked for since `hold`, and the way to let one go. */
const held = new Map<string, (answer: unknown) => void>();
const hold = () => {
  mocks.get.mockClear();
  mocks.get.mockImplementation((path: string) => new Promise((resolve) => held.set(path, resolve)));
};
const readAgain = (): readonly string[] => mocks.get.mock.calls.map(([path]: string[]) => path).toSorted();
/** Query tells its readers on a timer, so what an answer changed is on screen a tick later and not before. */
const settled = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
const land = async (path: string, value: unknown) => {
  held.get(path)?.(ok(value));
  await settled();
};

const words = ro.platform.taxonomy;
const region = (title: string) => screen.getByRole('region', { name: title });

/** The screen at `view`, every read that view has answered, and the way to its other views. */
async function openScreen(view: TaxonomyView) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity }, mutations: { retry: false } },
  });
  const at = (open: TaxonomyView) => (
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>
        <TaxonomyConsoleSection
          search={open === TAXONOMY_VIEW.VERSIONS ? {} : { view: open, from: FROM, to: TO }}
          onSearchChange={() => undefined}
        />
      </QueryClientProvider>
    </IntlProvider>
  );
  const user = userEvent.setup();
  const readExposure = async () => user.click(await screen.findByRole('button', { name: words.exposure.read }));
  const { rerender } = render(at(view));
  if (view === TAXONOMY_VIEW.RUNS) await readExposure();
  await waitFor(() => expect(readAgain()).toEqual(READS[view].toSorted()));
  await settled();
  const turnTo = async (next: TaxonomyView) => {
    rerender(at(next));
    await settled();
  };
  return { user, turnTo, readExposure };
}

const choose = async (input: { readonly user: ReturnType<typeof userEvent.setup>; readonly field: string; readonly option: string }) => {
  await input.user.click(screen.getByRole('combobox', { name: input.field }));
  await input.user.click(await screen.findByRole('option', { name: input.option }));
};

beforeEach(() => {
  vi.clearAllMocks();
  held.clear();
  mocks.get.mockImplementation((path: string) => Promise.resolve(ok(OPENING[path])));
  mocks.put.mockResolvedValue(ok({ id: 'published' }));
  mocks.navigate.mockResolvedValue(undefined);
});

describe('A-04 · a write and the reads after it', () => {
  it('frees the mapping’s button on the console read alone, and publishes next against the revision it brought', async () => {
    const { user } = await openScreen(TAXONOMY_VIEW.MAPPING);
    const publish = () => within(region(words.mapping.title)).getByRole('button', { name: words.mapping.publish });
    hold();

    await user.click(publish());
    await waitFor(() => expect(mocks.put).toHaveBeenCalledTimes(1));
    await settled();
    expect(readAgain()).toEqual([CONSOLE]);
    expect(publish()).toHaveAttribute('aria-busy', 'true');

    await land(CONSOLE, consoleAt(5));
    expect(publish()).not.toHaveAttribute('aria-busy', 'true');

    await user.click(publish());
    await waitFor(() => expect(mocks.put).toHaveBeenCalledTimes(2));
    expect(mocks.put.mock.calls.map(([, body]: { readonly expectedRevision: number }[]) => body.expectedRevision)).toEqual([4, 5]);
  });

  it('frees the adoption’s button on the console read alone, and adopts next against the revision it brought', async () => {
    mocks.post.mockResolvedValue(ok({ id: 'adopted' }));
    const { user } = await openScreen(TAXONOMY_VIEW.VERSIONS);
    const form = within(region(words.adoption.title));
    const adopt = () => form.getByRole('button', { name: words.adoption.adopt });
    await choose({ user, field: words.adoption.version, option: TO });
    await choose({ user, field: words.adoption.template, option: '1.3.0' });
    fireEvent.change(form.getByLabelText(words.adoption.day), { target: { value: '2099-01-01' } });
    const write = [mocks.put, mocks.post];
    const written = () => write.flatMap((method) => method.mock.calls.map(([, body]: { readonly expectedRevision: number }[]) => body.expectedRevision));
    hold();

    await user.click(adopt());
    await waitFor(() => expect(written()).toEqual([4]));
    await settled();
    expect(readAgain()).toEqual([CONSOLE]);
    expect(adopt()).toHaveAttribute('aria-busy', 'true');

    await land(CONSOLE, consoleAt(5));
    expect(adopt()).not.toHaveAttribute('aria-busy', 'true');

    await user.click(adopt());
    await waitFor(() => expect(written()).toEqual([4, 5]));
  });

  it('settles a registration on the console read, and reads what else it changed when its view next opens', async () => {
    mocks.post.mockResolvedValue(ok({ id: 'registered' }));
    const { user, turnTo, readExposure } = await openScreen(TAXONOMY_VIEW.RUNS);
    await turnTo(TAXONOMY_VIEW.MAPPING);
    await turnTo(TAXONOMY_VIEW.VERSIONS);
    const versions = within(region(words.versions.title));
    hold();

    await user.click(versions.getByRole('button', { name: words.versions.register }));
    await waitFor(() => expect(readAgain()).toEqual([CONSOLE]));
    expect(versions.getByRole('button', { name: words.versions.register })).toHaveAttribute('aria-busy', 'true');

    await land(CONSOLE, consoleAt(4, { candidates: [] }));
    expect(versions.queryByRole('button', { name: words.versions.register })).not.toBeInTheDocument();
    expect(versions.getByText(words.versions.noCandidates)).toBeInTheDocument();

    // The pair's label diff and the runs are as they were: a version registered changes neither.
    await turnTo(TAXONOMY_VIEW.MAPPING);
    expect(readAgain()).toEqual([CONSOLE, PROPOSAL].toSorted());
    await turnTo(TAXONOMY_VIEW.RUNS);
    await readExposure();
    expect(readAgain()).toEqual([CONSOLE, EXPOSURE, PROPOSAL].toSorted());
  });

  it('goes to a started run’s page with nothing read again, and counts what a run reaches afresh next time', async () => {
    mocks.post.mockImplementation((path: string) =>
      Promise.resolve(
        ok(path === PREVIEW ? { determination: 'compatible', reports: 3, organizations: 2, leftOut: 0 } : { id: 'run-1' }),
      ),
    );
    const previews = () => mocks.post.mock.calls.filter(([path]: string[]) => path === PREVIEW).length;
    const { user } = await openScreen(TAXONOMY_VIEW.RUNS);
    const start = `Mutați rapoartele de la ${FROM} la ${TO}`;
    await user.click(screen.getByRole('button', { name: start }));
    const confirm = await screen.findByRole('button', { name: 'Mutați 3 rapoarte' });
    hold();

    await user.click(confirm);
    await waitFor(() =>
      expect(mocks.navigate).toHaveBeenCalledWith({ to: '/taxonomy/runs/$runId', params: { runId: 'run-1' } }),
    );
    expect(readAgain()).toEqual([]);
    expect(previews()).toBe(1);

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: words.start.cancel }));
    await user.click(screen.getByRole('button', { name: start }));
    await waitFor(() => expect(previews()).toBe(2));
  });

  it('counts what a run reaches afresh once the mapping that decides how it lands is published', async () => {
    mocks.post.mockResolvedValue(ok({ determination: 'compatible', reports: 3, organizations: 2, leftOut: 0 }));
    const { user, turnTo } = await openScreen(TAXONOMY_VIEW.RUNS);
    const openStart = () => user.click(screen.getByRole('button', { name: `Mutați rapoartele de la ${FROM} la ${TO}` }));
    const cancel = () => user.click(screen.getByRole('button', { name: words.start.cancel }));
    const read = () => screen.findByRole('button', { name: 'Mutați 3 rapoarte' });
    await openStart();
    await read();
    await cancel();

    // Kept between openings while nothing that decides it has changed, since each count of it is logged.
    await openStart();
    await read();
    expect(mocks.post).toHaveBeenCalledTimes(1);
    await cancel();

    await turnTo(TAXONOMY_VIEW.MAPPING);
    await user.click(within(region(words.mapping.title)).getByRole('button', { name: words.mapping.publish }));
    await waitFor(() => expect(mocks.put).toHaveBeenCalledTimes(1));
    await settled();
    await turnTo(TAXONOMY_VIEW.RUNS);
    await openStart();
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(2));
  });
});

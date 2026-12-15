import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'use-intl';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { TaxonomyConsole } from '@easyesg/contracts';
import { ro } from '~/test/whole-catalogue';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { TaxonomyConsoleSection } from './taxonomy-console-section';

/**
 * A-04 between a write's answer and the reads behind it (task 278.2; `architecture.md` §12.5.6's task-278 row (2)). The
 * api client is the seam and the queries are the product's own, so what a write reads again is counted rather than
 * stated, and **every read after a write is held** until the case lets it go.
 *
 * A write stays busy until the console read lands and for nothing else: that read brings the revision the next press
 * must carry. A run's start waits for no read at all.
 */
const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), navigate: vi.fn() }));

vi.mock('~/realm/api/api-client', () => ({ api: { get: mocks.get, post: mocks.post, put: mocks.put } }));
vi.mock('@tanstack/react-router', () => ({
  useLocation: () => ({ href: '/taxonomy' }),
  useNavigate: () => mocks.navigate,
  Link: ({ children }: { readonly children: ReactNode }) => <span>{children}</span>,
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
  [`/admin/taxonomy/label-diff/${FROM}/${TO}?locale=ro`]: { from: FROM, to: TO, locale: 'ro', official: true, entries: [] },
  '/admin/taxonomy/migration-runs': { runs: [] },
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

async function openScreen() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
      <QueryClientProvider client={queryClient}>
        <TaxonomyConsoleSection search={{ from: FROM, to: TO }} onSearchChange={() => undefined} />
      </QueryClientProvider>
    </IntlProvider>,
  );
  const user = userEvent.setup();
  // The exposure is read too, so every read the screen has is one a write could wait for.
  await user.click(await screen.findByRole('button', { name: words.exposure.read }));
  await waitFor(() => expect(mocks.get).toHaveBeenCalledTimes(Object.keys(OPENING).length));
  await settled();
  return user;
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
    const user = await openScreen();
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
    const user = await openScreen();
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

  it('settles a registration on the console read, with what else it changed still being read', async () => {
    mocks.post.mockResolvedValue(ok({ id: 'registered' }));
    const user = await openScreen();
    const versions = within(region(words.versions.title));
    hold();

    await user.click(versions.getByRole('button', { name: words.versions.register }));
    await waitFor(() => expect(readAgain()).toEqual([CONSOLE, EXPOSURE, PROPOSAL].toSorted()));
    expect(versions.getByRole('button', { name: words.versions.register })).toHaveAttribute('aria-busy', 'true');

    await land(CONSOLE, consoleAt(4, { candidates: [] }));
    expect(versions.queryByRole('button', { name: words.versions.register })).not.toBeInTheDocument();
    expect(versions.getByText(words.versions.noCandidates)).toBeInTheDocument();
  });

  it('goes to a started run’s page with nothing read again, and counts what a run reaches afresh next time', async () => {
    mocks.post.mockImplementation((path: string) =>
      Promise.resolve(
        ok(path === PREVIEW ? { determination: 'compatible', reports: 3, organizations: 2, leftOut: 0 } : { id: 'run-1' }),
      ),
    );
    const previews = () => mocks.post.mock.calls.filter(([path]: string[]) => path === PREVIEW).length;
    const user = await openScreen();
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
    const user = await openScreen();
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

    await user.click(within(region(words.mapping.title)).getByRole('button', { name: words.mapping.publish }));
    await waitFor(() => expect(mocks.put).toHaveBeenCalledTimes(1));
    await settled();
    await openStart();
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(2));
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RULE_FAMILY, type RuleFamilySet, type RuleReach, type RuleRevision } from '@easyesg/contracts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { IntlProvider } from 'use-intl';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONSOLE_LOCALE, CONSOLE_TIME_ZONE, formats } from '~/i18n';
import { ro } from '~/test/whole-catalogue';
import { RULES_CONSOLE_QUERY_KEY } from '../../../queries/rules-console';
import { useRuleSet } from '../../../queries/use-rule-set';
import { REACH_WAIT_MS } from '../../../tools/editing/rules-reach';
import { SET_ACT } from '../../../tools/editing/set-acts';
import { SetConfirmation } from './set-confirmation';
import { SetNotice } from './set-notice';

/**
 * A change to what is in force, from the press that asks to the act that makes it (task 296; UX-123; `architecture.md`
 * §12.5.6's task-296 row (4), (6)). The api client is the seam and everything above it is the product's own, so what is
 * held here is which request a press makes and when the change itself is sent — never before its number, and never held
 * up for good by a number that does not come.
 */
const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock('~/realm/api/api-client', () => ({ api: mocks }));

const IN_FORCE: RuleRevision = { revision: 7, validFrom: '2026-01-01', validTo: null, payload: {}, publishedAt: 0, revertsTo: 6 };
const SET: RuleFamilySet = { family: RULE_FAMILY.APPLICABILITY, scope: 'vsme', nextRevision: 8, revisions: [IN_FORCE], draft: null };
const CONTENT = { payload: { rules: [] }, validFrom: null, validTo: null };
const READ = { revisions: [7], draftedAt: null };

const PATH = '/admin/rules/applicability/vsme';
const PREVIEW = `${PATH}/preview`;
const COUNT = '/admin/rules/reach/a-count';

const ok = (value: unknown) => ({ status: 'ok', value, messages: [] });
const counting = ok({ id: 'a-count', reach: null });
const counted = (reach: RuleReach) => ok({ id: null, reach });
const refused = { status: 'problem', problem: { type: 'about:blank', title: 'Un coleg a publicat', status: 409 } };

const words = ro.platform.rules.set;
const PUBLISH = 'Publicați revizia 8';

function Editor() {
  const editing = useRuleSet<string, null>({ set: SET, open: () => ({ header: null, items: [] }) });
  const acts = { publish: { act: SET_ACT.PUBLISH, content: CONTENT }, revert: { act: SET_ACT.REVERT, revision: 7 } } as const;
  return (
    <>
      <SetNotice family={SET.family} notice={editing.acts.notice} onDismiss={editing.dismiss} />
      <button type="button" aria-label="ask-publish" onClick={() => editing.ask(acts.publish)} />
      <button type="button" aria-label="ask-revert" onClick={() => editing.ask(acts.revert)} />
      <SetConfirmation set={SET} revision={IN_FORCE} editing={editing} />
    </>
  );
}

const opened = async (ask: 'ask-publish' | 'ask-revert') => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData(RULES_CONSOLE_QUERY_KEY, ok({ sets: [SET] }));
  render(
    <QueryClientProvider client={client}>
      <IntlProvider locale={CONSOLE_LOCALE} messages={ro} formats={formats} timeZone={CONSOLE_TIME_ZONE}>
        <Editor />
      </IntlProvider>
    </QueryClientProvider>,
  );
  await press(ask);
  return client;
};
const passed = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const button = (name: string) => screen.getByRole('button', { name });
/** A press and what follows it at once — by `fireEvent`, since user-event waits on the clock this file holds. */
const press = async (name: string) => {
  fireEvent.click(button(name));
  await passed(0);
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetAllMocks();
});
afterEach(() => vi.useRealTimers());

describe('a change to what is in force, confirmed over how many it reaches', () => {
  it('is not sent while its number is on its way, and is once it is in', async () => {
    mocks.post.mockResolvedValue(counting);
    mocks.get.mockResolvedValue(counting);
    mocks.put.mockResolvedValue(ok({ id: 'v', revision: 8 }));
    await opened('ask-publish');
    expect(mocks.post.mock.calls).toEqual([[PREVIEW, { ...CONTENT, read: READ }]]);
    expect(screen.getByRole('status')).toHaveTextContent(words.ask.reach.counting);
    expect(button(PUBLISH)).toBeDisabled();
    expect(button(words.ask.publish.cancel)).toBeEnabled();

    // Asked after once a second, and no longer once it is in.
    await passed(1000);
    mocks.get.mockResolvedValue(counted({ organizations: 3, reports: 24 }));
    await passed(1500);
    expect(screen.getByRole('status')).toHaveTextContent('Schimbarea ajunge la 3 organizații, cu 24 de rapoarte deschise.');
    const asked = mocks.get.mock.calls.length;
    expect(mocks.get.mock.calls.every(([path]) => path === COUNT)).toBe(true);
    await passed(5000);
    expect(mocks.get).toHaveBeenCalledTimes(asked);

    expect(mocks.put).not.toHaveBeenCalled();
    await press(PUBLISH);
    expect(mocks.put.mock.calls).toEqual([[PATH, { ...CONTENT, read: READ }]]);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByText('Revizia 8 a fost publicată')).toBeInTheDocument();
  });

  it('says none in words, for a revision gone back from as for one published', async () => {
    mocks.post.mockResolvedValue(counted({ organizations: 0, reports: 0 }));
    await opened('ask-revert');
    expect(mocks.post.mock.calls).toEqual([[`${PATH}/reversion/preview`, { revision: 7 }]]);
    expect(screen.getByRole('status')).toHaveTextContent('Acum nu ajunge la niciun raport deschis, deci la nicio organizație.');
    expect(mocks.get).not.toHaveBeenCalled();
    await press('Reveniți la revizia 6');
    expect(mocks.post).toHaveBeenLastCalledWith(`${PATH}/reversion`, { revision: 7 });
  });

  it('is told the number is unknown once it has been waited for, and counts again or goes on without it', async () => {
    mocks.post.mockResolvedValue(counting);
    mocks.get.mockResolvedValue(counting);
    mocks.put.mockResolvedValue(ok({ id: 'v', revision: 8 }));
    await opened('ask-publish');
    await passed(REACH_WAIT_MS - 1000);
    expect(screen.queryByRole('alert')).toBeNull();
    await passed(2000);
    expect(screen.getByRole('alert')).toHaveTextContent(words.ask.reach.unknown.title);
    const asked = mocks.get.mock.calls.length;
    await passed(5000);
    expect(mocks.get).toHaveBeenCalledTimes(asked);

    mocks.post.mockResolvedValue({ status: 'unreachable' });
    await press(words.ask.reach.unknown.again);
    expect(mocks.post).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('alert')).toHaveTextContent(words.ask.reach.unknown.title);

    await press(words.ask.publish.confirmUnknown);
    expect(mocks.put).toHaveBeenCalledOnce();
  });

  it('is refused as its dialogue opens where the change would be, and the set says why', async () => {
    mocks.post.mockResolvedValue(refused);
    const client = await opened('ask-publish');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('Un coleg a publicat');
    // A colleague's change is what the operator finds next, as after an act refused for one.
    expect(client.getQueryState(RULES_CONSOLE_QUERY_KEY)?.isInvalidated).toBe(true);
    expect(mocks.put).not.toHaveBeenCalled();
  });

  it('withdrawn, is answered by nothing that was still on its way', async () => {
    let answer: (outcome: unknown) => void = () => undefined;
    mocks.post.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await opened('ask-publish');
    await press(words.ask.publish.cancel);
    answer(refused);
    await passed(0);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

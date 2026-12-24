import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { API_OUTCOME, type AdminRosterRow } from '@easyesg/contracts';
import { Button } from '@easyesg/ui';
import { useCallback, useMemo, useReducer } from 'react';
import { useTranslations } from 'use-intl';
import type { SearchChange } from '~/shared/search-change';
import { runAccountControl } from '../../../queries/account-actions';
import { ADMIN_ROSTER_QUERY_KEY } from '../../../queries/admin-roster';
import { SYSTEM_AUDIT_LOG_QUERY_KEY } from '../../../queries/system-audit-log';
import {
  ACCOUNT_ACTION_EVENT,
  INITIAL_ACCOUNT_ACTION_STATE,
  accountActionReducer,
  type AccountAction,
} from '../../../tools/account-action-state';
import { controlDisclosesConsequence } from '../../../tools/account-controls';
import {
  ACCOUNTS_PANEL,
  ACCOUNTS_VIEW,
  withInvitePanel,
  withSelected,
  type AccountsSearch,
} from '../../../tools/accounts-search';
import { rosterTallyOf } from '../../../tools/roster-tally';
import { AccountsPage } from '../../page/accounts-page';
import { AccountConfirmation } from '../confirm/account-confirmation';
import { InviteForm } from '../invite/invite-form';
import { RosterList } from '../list/roster-list';
import { AccountNotice } from '../notice/account-notice';
import { AccountRecord } from '../record/account-record';

/**
 * A-08's account table, ready (task 67.4) — the screen's title with its invitation control, the notice, the
 * table, the record or the invitation form, and the confirmation a suspension or removal asks for
 * (UX-70).
 *
 * **The table keeps the full width since task 170** (`design_spec.md` §5.2's preamble): the record and
 * the invitation form open in a dialogue over it, mounted while the address names one, and a row's own
 * controls sit in its last column, each taking the same `request` the record's buttons take — so a
 * suspension asks its question whether it began in the menu or in the record, and opens that question
 * over whichever is showing.
 *
 * **The notice follows the operator's eye**: inside the open dialogue, which covers the page, and above
 * the table otherwise — one element, placed in one of the two.
 *
 * **Every action invalidates the roster and the log together**: the state column moves, and the log
 * gains the row `AuditInterceptor` wrote for it, so an operator who turns to it next sees what they did.
 *
 * **The reader's own row leads to A-19** (task 294), with this address to come back to — what an operator may do to
 * their own account is there and not here.
 */
export function RosterBoard({
  rows,
  search,
  operatorId,
  onSearchChange,
}: {
  readonly rows: readonly AdminRosterRow[];
  readonly search: AccountsSearch;
  readonly operatorId: string;
  readonly onSearchChange: SearchChange<AccountsSearch>;
}) {
  const t = useTranslations('platform.accounts');
  const queryClient = useQueryClient();
  const router = useRouter();
  const [state, dispatch] = useReducer(accountActionReducer, INITIAL_ACCOUNT_ACTION_STATE);
  const { mutate: run } = useMutation({ mutationFn: runAccountControl });

  const settle = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ADMIN_ROSTER_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: SYSTEM_AUDIT_LOG_QUERY_KEY }),
    ]);
  }, [queryClient]);

  const perform = useCallback(
    (action: AccountAction) => {
      dispatch({ type: ACCOUNT_ACTION_EVENT.STARTED, action });
      run(
        { control: action.control, rowId: action.rowId },
        {
          onSuccess: (outcome) => {
            dispatch(
              outcome.status === API_OUTCOME.Ok
                ? { type: ACCOUNT_ACTION_EVENT.SUCCEEDED }
                : { type: ACCOUNT_ACTION_EVENT.REFUSED, failure: outcome },
            );
            void settle();
          },
        },
      );
    },
    [run, settle],
  );

  // The address is read as the operator leaves rather than as the list is drawn, so opening a record redraws no row.
  const onOwnCredentials = useCallback(
    () => void router.navigate({ to: '/credentials', search: { from: router.state.location.href } }),
    [router],
  );

  // Stable, because the record's buttons and every row's menu are rebuilt from it — and `reactCompiler`
  // is off (AD-9).
  const request = useCallback(
    (action: AccountAction) => {
      if (controlDisclosesConsequence(action.control)) {
        dispatch({ type: ACCOUNT_ACTION_EVENT.CONFIRMATION_REQUESTED, action });
      } else {
        perform(action);
      }
    },
    [perform],
  );

  const onOpen = useCallback(
    (id: string) => onSearchChange((current) => withSelected(current, id)),
    [onSearchChange],
  );

  const inviting = search.panel === ACCOUNTS_PANEL.INVITE;
  const selected = inviting
    ? null
    : (rows.find((row) => row.id === search.selected) ?? null);
  // One object per reading of the roster: the list is memoized on it, with the callbacks above.
  const tally = useMemo(() => rosterTallyOf(rows), [rows]);

  const notice = (
    <AccountNotice
      notice={state.notice}
      onDismiss={() => dispatch({ type: ACCOUNT_ACTION_EVENT.NOTICE_DISMISSED })}
    />
  );

  return (
    <AccountsPage
      view={ACCOUNTS_VIEW.ROSTER}
      accounts={tally.accounts}
      action={
        <Button type="button" onClick={() => onSearchChange((current) => withInvitePanel(current, true))}>
          {t('invite')}
        </Button>
      }
    >
      {inviting || selected !== null ? null : notice}

      <RosterList
        rows={rows}
        tally={tally}
        operatorId={operatorId}
        busy={state.pending !== null}
        onOpen={onOpen}
        onControl={request}
        onOwnCredentials={onOwnCredentials}
      />

      {inviting ? (
        <InviteForm
          notice={notice}
          onSent={(email) => {
            dispatch({ type: ACCOUNT_ACTION_EVENT.INVITATION_SENT, email });
            onSearchChange((current) => withInvitePanel(current, false));
            void settle();
          }}
          onCancel={() => onSearchChange((current) => withInvitePanel(current, false))}
        />
      ) : null}
      {selected === null ? null : (
        <AccountRecord
          row={selected}
          operatorId={operatorId}
          pending={state.pending}
          notice={notice}
          onControl={request}
          onOwnCredentials={onOwnCredentials}
          onClose={() => onSearchChange((current) => withSelected(current, null))}
        />
      )}

      <AccountConfirmation
        action={state.confirming}
        busy={state.pending !== null}
        onConfirm={() => {
          if (state.confirming !== null) perform(state.confirming);
        }}
        onCancel={() => dispatch({ type: ACCOUNT_ACTION_EVENT.CONFIRMATION_CANCELLED })}
      />
    </AccountsPage>
  );
}

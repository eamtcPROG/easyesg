'use client';

import type { AdvisorRosterEntry, ApiFailure } from '@easyesg/contracts';
import { Button, BUTTON_VARIANT, Callout, ConsequenceDialogue, OverflowMenu } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useCallback, useState, useTransition } from 'react';
import { useOrganizationSwitch } from '@/features/organization/switcher/components/organization-switch-provider';
import { API_OUTCOME } from '@/lib/api-outcome';
import { failureNotice } from '@/lib/notice';
import { endEngagementAction } from '../../actions/actions';
import { rosterRowActions, type RosterEnding } from '../../tools/roster';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';
import styles from '../shared/roster.module.css';

/** The dialogue is closed, or open — with why the last confirmation failed, where it did. One value, not two. */
type EndingState = { readonly open: false } | { readonly open: true; readonly failure: ApiFailure | null };

/**
 * A roster row's end (task 118.1; `design_spec.md` S-40): *enter* on an active entry, and the ⋯ holding UC-200's one
 * act — *end engagement* on an active entry, *withdraw request* on a pending one — behind its consequence dialogue
 * (UX-70). A record (declined, revoked, expired, ended) offers neither and draws nothing.
 *
 * **Entering is the switcher's own choice** (FR-199; UC-205): `useOrganizationSwitch().choose` sends what is unsent
 * first, asks the server, which judges the relationship and the scope, and lands the reader on the client's S-05 — UX-3,
 * the roster having no equivalent inside a client. A refusal (403 `advisor-access-refused`) is the switcher's notice
 * below the band, in the api's words for its `standing`, with the switch not made.
 *
 * **A refusal or a failure of the ending keeps the dialogue open with the api's words in it**, as the report deletion
 * does; a success closes it and tells the list, which says what happened above it.
 */
export function RosterRowActions({
  entry,
  onEndedAction,
}: {
  readonly entry: AdvisorRosterEntry;
  readonly onEndedAction: (ended: { readonly ending: RosterEnding; readonly client: string }) => void;
}) {
  const t = useTranslations(ROSTER_MESSAGES);
  const { choose, pendingOrganizationId } = useOrganizationSwitch();
  const [state, setState] = useState<EndingState>({ open: false });
  const [ending, startEnding] = useTransition();
  const offered = rosterRowActions(entry.state);
  const client = entry.clientName ?? t('unnamed');
  const act = offered.ending;

  const confirm = useCallback(() => {
    if (act === null) return;
    startEnding(async () => {
      const outcome = await endEngagementAction({ relationshipId: entry.id });
      if (outcome.status === API_OUTCOME.Ok) {
        setState({ open: false });
        onEndedAction({ ending: act, client });
        return;
      }
      setState({ open: true, failure: outcome });
    });
  }, [act, client, entry.id, onEndedAction]);

  if (!offered.enter && act === null) return null;

  const failed =
    state.open && state.failure !== null
      ? failureNotice({
          outcome: state.failure,
          unreachable: { title: t('ending.unreachable.title'), body: t('ending.unreachable.body') },
        })
      : null;

  return (
    <div className={styles.actions}>
      {offered.enter ? (
        <Button
          variant={BUTTON_VARIANT.SECONDARY}
          aria-label={t('enterNamed', { client })}
          busy={pendingOrganizationId === entry.clientOrganizationId}
          onClick={() => choose(entry.clientOrganizationId)}
        >
          {t('enter')}
        </Button>
      ) : null}
      {act === null ? null : (
        <>
          <OverflowMenu
            label={t('menu', { client })}
            items={[
              {
                key: act,
                label: t(`ending.${act}.item`),
                destructive: true,
                onSelect: () => setState({ open: true, failure: null }),
              },
            ]}
          />
          <ConsequenceDialogue
            open={state.open}
            object={client}
            title={t(`ending.${act}.title`)}
            consequence={t(`ending.${act}.consequence`)}
            retained={t(`ending.${act}.retained`)}
            confirmLabel={t(`ending.${act}.confirm`)}
            cancelLabel={t('ending.cancel')}
            busy={ending}
            failure={
              failed === null ? undefined : (
                <Callout intent={failed.intent} title={failed.title} action={failed.action}>
                  {failed.body}
                </Callout>
              )
            }
            onConfirm={confirm}
            onCancel={() => setState({ open: false })}
          />
        </>
      )}
    </div>
  );
}

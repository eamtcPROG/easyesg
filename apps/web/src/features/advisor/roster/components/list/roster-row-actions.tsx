'use client';

import { Button, BUTTON_VARIANT, OverflowMenu, RowControl } from '@easyesg/ui';
import { LogIn, RotateCcw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { useOrganizationSwitch } from '@/features/organization/switcher/components/organization-switch-provider';
import { Link } from '@/i18n/navigation';
import { ROUTES } from '@/lib/routes';
import { ROSTER_CONTROL, ROSTER_ENDING, type RosterEnding, type RosterRow } from '../../tools/roster';
import { ROSTER_MESSAGES } from '../../../shared/roster-messages';
import { RosterEndDialogue, type EndingState } from './roster-end-dialogue';

/**
 * A roster row's one control (task 293; `design_spec.md` S-40), as wide on every row: *enter* a granted client, with
 * *end engagement* in the menu joined to it; *withdraw request* on a waiting one; *ask again* on a closed one, which
 * leads to S-41, the roster holding neither the administrator's address nor a code to ask with.
 *
 * **Entering is the switcher's own choice** (FR-199; UC-205): `useOrganizationSwitch().choose` sends what is unsent
 * first, asks the server, which judges the relationship and the scope, and lands the reader on the client's S-05 — UX-3,
 * the roster having no equivalent inside a client. A refusal (403 `advisor-access-refused`) is the switcher's notice
 * below the band, in the api's words for its `standing`, with the switch not made.
 */
export function RosterRowActions({
  entry,
  onEndedAction,
}: {
  readonly entry: RosterRow;
  readonly onEndedAction: (ended: { readonly ending: RosterEnding; readonly client: string }) => void;
}) {
  const t = useTranslations(ROSTER_MESSAGES);
  const { choose, pendingOrganizationId } = useOrganizationSwitch();
  const [ending, setEnding] = useState<EndingState>({ open: false });
  const client = entry.clientName ?? t('unnamed');
  const openEnding = useCallback(() => setEnding({ open: true, failure: null }), []);

  switch (entry.control) {
    case ROSTER_CONTROL.ENTER:
      return (
        <>
          <RowControl
            menu={
              <OverflowMenu
                label={t('menu', { client })}
                items={[
                  {
                    key: ROSTER_ENDING.END,
                    label: t('ending.end.item'),
                    destructive: true,
                    onSelect: openEnding,
                  },
                ]}
              />
            }
          >
            <Button
              variant={BUTTON_VARIANT.SECONDARY}
              aria-label={t('enterNamed', { client })}
              busy={pendingOrganizationId === entry.clientOrganizationId}
              onClick={() => choose(entry.clientOrganizationId)}
            >
              <LogIn aria-hidden="true" />
              {t('enter')}
            </Button>
          </RowControl>
          <RosterEndDialogue
            state={ending}
            ending={ROSTER_ENDING.END}
            relationshipId={entry.id}
            client={client}
            onStateChangeAction={setEnding}
            onEndedAction={onEndedAction}
          />
        </>
      );
    case ROSTER_CONTROL.WITHDRAW:
      return (
        <>
          <RowControl>
            <Button
              variant={BUTTON_VARIANT.SECONDARY}
              aria-label={t('withdrawNamed', { client })}
              onClick={openEnding}
            >
              <X aria-hidden="true" />
              {t('ending.withdraw.item')}
            </Button>
          </RowControl>
          <RosterEndDialogue
            state={ending}
            ending={ROSTER_ENDING.WITHDRAW}
            relationshipId={entry.id}
            client={client}
            onStateChangeAction={setEnding}
            onEndedAction={onEndedAction}
          />
        </>
      );
    case ROSTER_CONTROL.ASK_AGAIN:
      return (
        <RowControl>
          <Button asChild variant={BUTTON_VARIANT.SECONDARY}>
            <Link href={ROUTES.CLIENT_REQUEST} aria-label={t('askAgainNamed', { client })}>
              <RotateCcw aria-hidden="true" />
              {t('askAgain')}
            </Link>
          </Button>
        </RowControl>
      );
    case null:
      return null;
    default: {
      const unhandled: never = entry.control;
      throw new Error(`Unhandled roster control: ${String(unhandled)}`);
    }
  }
}

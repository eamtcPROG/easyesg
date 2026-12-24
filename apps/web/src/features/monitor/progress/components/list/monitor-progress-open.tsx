'use client';

import { Button, BUTTON_VARIANT, RowControl } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { useOrganizationSwitch } from '@/features/organization/switcher/components/organization-switch-provider';
import { MONITOR_PROGRESS_MESSAGES } from '../shared/monitor-progress-messages';

/**
 * A row's *Open the report* (FR-225; `design_spec.md` S-47): the switcher's own choice, as S-42's *enter* — the officer's
 * entry lands on the client's named report, or its reports where it names several (`architecture.md` §12.5.6's task-248
 * row (4)). A refusal is the switcher's notice below the band.
 *
 * **On every row** (task 293), waiting where the company has chosen no report — there is nothing to open — and pointing at
 * the words beside it that say so.
 */
export function MonitorProgressOpen({
  clientOrganizationId,
  client,
  unavailable,
}: {
  readonly clientOrganizationId: string;
  readonly client: string;
  /** Null where the report may be opened; otherwise the id of the words saying why it may not. */
  readonly unavailable: { readonly describedBy: string } | null;
}) {
  const t = useTranslations(MONITOR_PROGRESS_MESSAGES);
  const { choose, pendingOrganizationId } = useOrganizationSwitch();

  return (
    <RowControl>
      <Button
        variant={BUTTON_VARIANT.SECONDARY}
        aria-label={t(unavailable === null ? 'openNamed' : 'openNotNamed', { client })}
        disabled={unavailable !== null}
        aria-describedby={unavailable?.describedBy}
        busy={pendingOrganizationId === clientOrganizationId}
        onClick={() => choose(clientOrganizationId)}
      >
        {t('open')}
      </Button>
    </RowControl>
  );
}

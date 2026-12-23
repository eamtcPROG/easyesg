import { useQuery } from '@tanstack/react-query';
import { API_OUTCOME, SUPPORT_ACCESS_STATE } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { REALM_READ } from '~/realm/tools/realm-read';
import { ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import type { SearchChange } from '~/shared/search-change';
import { grantsWithRequestsQuery, supportAccessLogQuery } from '../../../queries/support-access';
import { mayReadUnder, readLogOutcome } from '../../../tools/support-access-read';
import {
  FIRST_LOG_PAGE,
  withGrant,
  withModule,
  withReport,
  type SupportAccessSearch,
} from '../../../tools/support-access-search';
import { GrantEnded } from '../states/grant-ended';
import { GrantGone } from '../states/grant-gone';
import { GrantModules } from '../regions/grant-modules';
import { GrantReports } from '../regions/grant-reports';
import { GrantStep } from '../regions/grant-step';
import { GrantWindow } from '../regions/grant-window';

/**
 * The organization's reports under a running grant (task 67.9; UC-85; FR-77 … FR-79) — A-07's exit, *the
 * organization's reports, read-only, for the granted window*, with **its own countdown above them** (UX-124).
 *
 * **The grant is found on the log's first page, which the in-progress region already read** (`FIRST_LOG_PAGE`), so
 * opening it costs no logged read of its own; the reports, a report's modules and a module's values are then each one
 * read, logged by the api before it answers. **What this region checks is what it can show honestly**: a grant that is
 * not running says it ended, and one that is not on the page or not this operator's says it is not in progress — the
 * api refuses the reads in both cases whatever this region draws.
 *
 * **Since task 238 a grant given with a request to support opens here too**, to any operator — found among the running
 * ones *Granted with a request* read, since it may sit past the log's first page.
 *
 * Loading and the screen's refusals are the in-progress region's to draw; this draws nothing until that read has
 * answered.
 */
export function GrantSection({
  search,
  operatorId,
  onSearchChange,
}: {
  readonly search: SupportAccessSearch;
  readonly operatorId: string;
  readonly onSearchChange: SearchChange<SupportAccessSearch>;
}) {
  const t = useTranslations('platform.supportAccess.grant');
  const tLog = useTranslations('platform.supportAccess.log');
  const query = useQuery(supportAccessLogQuery(FIRST_LOG_PAGE));
  const withRequests = useQuery(grantsWithRequestsQuery());

  if (search.request === undefined || query.data === undefined) return null;
  const read = readLogOutcome({ outcome: query.data, view: FIRST_LOG_PAGE });
  if (read.kind !== REALM_READ.READY) return null;

  const close = () => onSearchChange((current) => withGrant(current, null));
  // Task 238: a grant given with a request may sit past the log's first page; *Granted with a request* read it.
  const given = withRequests.data?.status === API_OUTCOME.Ok ? withRequests.data.value.items : [];
  const entry = [...read.page.rows, ...given].find((row) => row.id === search.request);
  if (entry === undefined || !mayReadUnder({ entry, operatorId })) return <GrantGone onClose={close} />;
  if (entry.state !== SUPPORT_ACCESS_STATE.ACTIVE || entry.expiresAt === null) return <GrantEnded onClose={close} />;

  const grant = { organizationId: entry.organizationId, requestId: entry.id };

  return (
    <ScreenCard
      id="support-access-grant"
      title={t('title', { organization: entry.organizationName ?? tLog('deletedOrganization') })}
      description={t('lede')}
      action={
        <Button type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={close}>
          {t('close')}
        </Button>
      }
    >
      <ScreenCardBody>
        <GrantWindow expiresAt={entry.expiresAt} />
        {search.report === undefined ? (
          <GrantReports grant={grant} onClose={close} onOpen={(reportId) => onSearchChange((current) => withReport(current, reportId))} />
        ) : search.module === undefined ? (
          <GrantModules
            grant={grant}
            reportId={search.report}
            onClose={close}
            onOpen={(module) => onSearchChange((current) => withModule(current, module))}
            onBack={() => onSearchChange((current) => withReport(current, null))}
          />
        ) : (
          <GrantStep
            grant={grant}
            reportId={search.report}
            module={search.module}
            onClose={close}
            onBack={() => onSearchChange((current) => withModule(current, null))}
          />
        )}
      </ScreenCardBody>
    </ScreenCard>
  );
}

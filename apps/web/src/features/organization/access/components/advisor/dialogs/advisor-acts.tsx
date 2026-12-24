'use client';

import type { ClientAccessEntry } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import type { NamedEntity } from '../../../tools/advisor-access';
import { useAccess } from '../../shared/access-context';
import { AccessDialog } from '../../shared/access-dialog';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import { ChangeForm } from './change-form';
import { RevokeConfirmation } from './revoke-confirmation';

/**
 * The two acts on a running grant, over its page (tasks 119.3, 119.4, 289) — the change and the revocation, each open
 * while the address says so. The page has already found the grant, so neither has to say it is gone: a grant that ended
 * meanwhile takes the page to that state, the dialogue with it.
 *
 * **The change is keyed on its opening**, so its form starts from the grant as the page was read each time it opens: it
 * lives outside the content that unmounts on close, and a form's defaults are read once, at mount.
 */
export function AdvisorActs({
  entry,
  entities,
}: {
  readonly entry: ClientAccessEntry;
  readonly entities: readonly NamedEntity[] | null;
}) {
  const t = useTranslations(ADVISOR_ACCESS_MESSAGES);
  const { panel } = useAccess();

  return (
    <>
      {entities === null ? (
        <AccessDialog panel={ACCESS_PANEL.CHANGE} title={t('change.heading', { firm: entry.firmName })}>
          <p className="t-body">{t('grant.entitiesUnavailable')}</p>
        </AccessDialog>
      ) : (
        <ChangeForm key={panel === ACCESS_PANEL.CHANGE ? 'open' : 'closed'} entry={entry} entities={entities} />
      )}
      <RevokeConfirmation entry={entry} />
    </>
  );
}

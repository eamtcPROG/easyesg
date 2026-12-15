'use client';

import { RELATIONSHIP_STATE, type ClientAccessEntry } from '@easyesg/contracts';
import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { entryFor, type NamedEntity } from '../../../tools/advisor-access';
import { AccessDialog } from '../../shared/access-dialog';
import { useAccess } from '../../shared/access-context';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';
import { AdvisorGone } from './advisor-gone';
import { ChangeForm } from './change-form';
import { CodeDialog } from './code-dialog';
import { ReviewForm } from './review-form';
import { RevokeConfirmation } from './revoke-confirmation';

/**
 * *Advisor access*'s four dialogues (task 119), each open while the address names it — the review, the change and the
 * revocation with the relationship (`?panel=review&relationship=…`, UX-4), the code with none. This picks each one's
 * arm from what the section read: **the entry the address names, in the state its dialogue acts on**
 * (`entryFor`), or the sentence saying it has moved on.
 *
 * **Each is keyed on its opening**, so a form starts from the page as it was read every time it opens — the dialogues
 * live outside the content that unmounts on close, and a form's defaults are read once, at mount — and the code's
 * dialogue forgets the code it showed. **The key carries the dialogue's name too**: the keyed dialogues are siblings,
 * and keyed on the opening alone the closed ones shared one key whenever a grant was active.
 */
export function AdvisorDialogs({
  entries,
  entities,
}: {
  readonly entries: readonly ClientAccessEntry[];
  readonly entities: readonly NamedEntity[] | null;
}) {
  const t = useTranslations(ADVISOR_ACCESS_MESSAGES);
  const { panel, relationship } = useAccess();
  const opening = (name: string) => (panel === name ? `${name}:open:${relationship ?? ''}` : `${name}:closed`);
  const pending = entryFor({ entries, relationshipId: relationship, state: RELATIONSHIP_STATE.PENDING });
  const active = entryFor({ entries, relationshipId: relationship, state: RELATIONSHIP_STATE.ACTIVE });

  return (
    <>
      {pending === null ? (
        <AdvisorGone panel={ACCESS_PANEL.REVIEW} />
      ) : (
        <ReviewForm key={opening(ACCESS_PANEL.REVIEW)} entry={pending} entities={entities} />
      )}
      {active === null ? (
        <AdvisorGone panel={ACCESS_PANEL.CHANGE} />
      ) : entities === null ? (
        <AccessDialog panel={ACCESS_PANEL.CHANGE} title={t('change.heading', { firm: active.firmName })}>
          <p className="t-body">{t('grant.entitiesUnavailable')}</p>
        </AccessDialog>
      ) : (
        <ChangeForm key={opening(ACCESS_PANEL.CHANGE)} entry={active} entities={entities} />
      )}
      {active === null ? <AdvisorGone panel={ACCESS_PANEL.REVOKE} /> : <RevokeConfirmation entry={active} />}
      <CodeDialog key={opening(ACCESS_PANEL.CODE)} />
    </>
  );
}

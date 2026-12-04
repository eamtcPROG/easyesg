'use client';

import { RELATIONSHIP_STATE, type RelationshipState } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button, OverflowMenu } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { ACCESS_PANEL } from '../../../tools/access-panel';
import { useAccess } from '../../shared/access-context';
import { ADVISOR_ACCESS_MESSAGES } from '../shared/advisor-access-messages';

/**
 * What can be done to one firm's entry (task 119.1, 119.3, 119.4): **a waiting request asks for an answer**, so it
 * carries a button rather than a menu; **a grant's verbs are the items of one ⋯** named for the firm, as a row's are on
 * the list above — the change, then the revocation set apart as the destructive item; a decline carries nothing. Each
 * opens its dialogue by the address, the relationship named (`access-panel.ts`).
 */
export function AdvisorEntryActions({
  id,
  state,
  firmName,
}: {
  readonly id: string;
  readonly state: RelationshipState;
  readonly firmName: string;
}) {
  const t = useTranslations(`${ADVISOR_ACCESS_MESSAGES}.actions`);
  const { openAdvisor } = useAccess();

  if (state === RELATIONSHIP_STATE.PENDING) {
    return (
      <div>
        <Button
          type="button"
          variant={BUTTON_VARIANT.SECONDARY}
          onClick={() => openAdvisor({ panel: ACCESS_PANEL.REVIEW, relationship: id })}
        >
          {t('review')}
        </Button>
      </div>
    );
  }
  if (state !== RELATIONSHIP_STATE.ACTIVE) return null;

  return (
    <div>
      <OverflowMenu
        label={t('menu', { firm: firmName })}
        items={[
          {
            key: 'change',
            label: t('change'),
            onSelect: () => openAdvisor({ panel: ACCESS_PANEL.CHANGE, relationship: id }),
          },
          {
            key: 'revoke',
            label: t('revoke'),
            onSelect: () => openAdvisor({ panel: ACCESS_PANEL.REVOKE, relationship: id }),
            destructive: true,
          },
        ]}
      />
    </div>
  );
}

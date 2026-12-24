import type { PlatformStatusRecord } from '@easyesg/contracts';
import { useId } from 'react';
import { useTranslations } from 'use-intl';
import { SCREEN_CARD_HEADING, ScreenCard } from '~/shared/screen-card';
import { ScreenCardBody } from '~/shared/screen-card-body';
import { PLATFORM_STATUS_MESSAGES } from '../shared/platform-status-messages';
import { PlatformStatusAttribution } from './platform-status-attribution';

/**
 * A-24's *what is published now* (task 294) — §4.6's change attribution, and under it what a publication does: S-32
 * reports it within seconds and the system audit log records it. The form's button is described by that sentence.
 */
export function PlatformStatusPublished({
  record,
  effectId,
}: {
  readonly record: PlatformStatusRecord;
  readonly effectId: string;
}) {
  const t = useTranslations(`${PLATFORM_STATUS_MESSAGES}.published`);
  const titleId = useId();

  return (
    <ScreenCard id={titleId} title={t('title')} heading={SCREEN_CARD_HEADING.MINOR}>
      <ScreenCardBody>
        <PlatformStatusAttribution record={record} />
        <p id={effectId} className="t-body border-t border-[var(--border-default)] pt-[var(--space-5)] text-[var(--text-body)]">
          {t('effect')}
        </p>
      </ScreenCardBody>
    </ScreenCard>
  );
}

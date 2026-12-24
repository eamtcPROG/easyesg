import { EmptyState, ListCard, ListCardMessage, PageHeading, TextLink } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { ACCESS_TAB_HREF } from '../../tools/access-tabs';
import { AccessBackBar, type ParentTab } from '../shared/access-back-bar';
import { ACCESS_MESSAGES } from '../shared/access-messages';

/**
 * A page whose grant is not running (task 289; `design_spec.md` S-16) — answered no, ended, or never this
 * organization's, all three alike, since telling them apart would say which addresses are somebody's. **A state rather
 * than *not found***: a notice may be opened after what it told of has changed, and the reader who followed one is
 * told so and where the list is.
 *
 * `answer` is what the last act came to — a revocation made here leaves the page in this state, and says so above it.
 */
export async function RecordNotRunning({ tab, answer }: { readonly tab: ParentTab; readonly answer: ReactNode }) {
  const t = await getTranslations(`${ACCESS_MESSAGES}.record`);
  return (
    <>
      <AccessBackBar tab={tab} current={t(`${tab}.title`)} />
      <PageHeading title={t(`${tab}.title`)} />
      {answer}
      <ListCard>
        <ListCardMessage>
          <EmptyState
            title={t('notRunning')}
            action={
              <TextLink asChild>
                <Link href={ACCESS_TAB_HREF[tab]}>{t(`${tab}.toList`)}</Link>
              </TextLink>
            }
          >
            {t(`${tab}.notRunning`)}
          </EmptyState>
        </ListCardMessage>
      </ListCard>
    </>
  );
}

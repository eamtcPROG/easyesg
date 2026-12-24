import { ListCard, ListCardMessage, PageHeading, Spinner } from '@easyesg/ui';
import { getTranslations } from 'next-intl/server';
import { AccessBackBar, type ParentTab } from '../shared/access-back-bar';
import { AccessRecordFrame } from '../shared/access-record-frame';
import { ACCESS_MESSAGES } from '../shared/access-messages';

/** A firm's page or a monitoring organization's while it is read (§8.1) — whose it is arrives with it, so the title is the kind's. */
export async function RecordLoading({ tab }: { readonly tab: ParentTab }) {
  const t = await getTranslations(`${ACCESS_MESSAGES}.record`);
  return (
    <AccessRecordFrame>
      <AccessBackBar tab={tab} current={t(`${tab}.title`)} />
      <PageHeading title={t(`${tab}.title`)} />
      <ListCard>
        <ListCardMessage>
          <p className="t-body" role="status">
            <Spinner /> {t('loading')}
          </p>
        </ListCardMessage>
      </ListCard>
    </AccessRecordFrame>
  );
}

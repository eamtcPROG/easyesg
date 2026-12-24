import { CONTENT_KIND, type ContentKind } from '@easyesg/contracts';
import { BUTTON_VARIANT, Button } from '@easyesg/ui';
import { useTranslations } from 'use-intl';
import { CONTENT_KIND_LABEL } from '../../../tools/content-kind-labels';

/**
 * What A-03's items start (tasks 67.5, 294): a new item of each kind, and the publication of what waits in review for
 * an operator whose roles may publish — presentation; the api judges every write (task 67.13).
 */
export function ContentStarts({
  canPublish,
  onCreate,
  onPublish,
}: {
  readonly canPublish: boolean;
  readonly onCreate: (kind: ContentKind) => void;
  readonly onPublish: () => void;
}) {
  const t = useTranslations('platform.content');
  const tKinds = useTranslations('platform.content.kinds');
  return (
    <>
      {Object.values(CONTENT_KIND).map((kind) => (
        <Button key={kind} type="button" variant={BUTTON_VARIANT.SECONDARY} onClick={() => onCreate(kind)}>
          {t('newItem', { kind: tKinds(CONTENT_KIND_LABEL[kind]) })}
        </Button>
      ))}
      {canPublish ? (
        <Button type="button" onClick={onPublish}>
          {t('publishSet')}
        </Button>
      ) : null}
    </>
  );
}

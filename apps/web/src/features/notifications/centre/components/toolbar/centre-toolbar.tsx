'use client';

import { BUTTON_VARIANT, Button, Select } from '@easyesg/ui';
import { CheckCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, type ReactNode } from 'react';
import { useRouter } from '@/i18n/navigation';
import { ROUTES, withQuery } from '@/lib/routes';
import { RecordNotice } from '@/shared/record-notice';
import { markAllNotificationsReadAction } from '../../../shared/actions/actions';
import { NOTICE_LIST_MESSAGES } from '../../../shared/components/notice-messages';
import { useNoticeAction } from '../../../shared/components/use-notice-action';
import { NOTICE_ORDER, isNoticeOrder } from '../../../shared/tools/notice-list-query';
import type { CentreCategory } from '../../tools/centre-categories';
import { centreViewQuery, type CentreView } from '../../tools/centre-view';
import { CENTRE_MESSAGES } from '../shared/centre-messages';
import styles from '../styles/centre.module.css';

/** The category choice's row for every category — a value of its own, since a `Select` may not hold an empty one. */
const EVERY_CATEGORY = 'all';

/**
 * S-26's one row above its list (task 289; §12.5.6's task-50.2 rows (2), (4), (6), (7)): the two views as tabs, then the
 * category, the order and *Mark all as read* at the end. On a phone each of the last three is a row of its own, as wide
 * as the screen.
 *
 * **A choice goes to the address** (UX-4), as the tabs do: each keeps the rest of the view and starts again at the first
 * page, since the page a reader was on holds other notices in the other order. **The category is drawn only when there
 * are two to choose between** — the caller's choices are empty otherwise (`centreCategories`).
 *
 * *Mark all* is every notice the unread count counts, for this reader alone, offered while something is unread, and
 * without a confirmation: each notice stays under *All* with the time it was marked, so nothing is lost by it. **Its
 * refusal stands under the whole row**, where a message has room to be read; that is why the row and the act are one
 * component.
 */
export function CentreToolbar({
  tabs,
  view,
  unread,
  categories,
}: {
  /** The two views, drawn on the server. */
  readonly tabs: ReactNode;
  readonly view: CentreView;
  readonly unread: number;
  readonly categories: readonly CentreCategory[];
}) {
  const t = useTranslations(CENTRE_MESSAGES);
  const tLists = useTranslations(NOTICE_LIST_MESSAGES);
  const router = useRouter();
  const { pending, refusal, run } = useNoticeAction();

  const show = (next: CentreView) => router.push(withQuery(ROUTES.NOTIFICATIONS, centreViewQuery(next)));

  // Fresh arrays each render otherwise, reaching `Select` as props; `reactCompiler` is off (AD-9).
  const categoryOptions = useMemo(
    () => [
      { value: EVERY_CATEGORY, label: t('category.all') },
      ...categories.map((category) => ({ value: category.key, label: category.name })),
    ],
    [categories, t],
  );
  const orderOptions = useMemo(
    () => [
      { value: NOTICE_ORDER.NEWEST, label: t('order.newest') },
      { value: NOTICE_ORDER.OLDEST, label: t('order.oldest') },
    ],
    [t],
  );

  return (
    <div className={styles.head}>
      <div className={styles.toolbar}>
        {tabs}
        <div className={styles.tools}>
          {categories.length === 0 ? null : (
            <div className={styles.category}>
              <Select
                label={t('category.label')}
                labelHidden
                options={categoryOptions}
                value={view.category ?? EVERY_CATEGORY}
                onValueChange={(value) =>
                  show({
                    ...view,
                    category: categories.find((category) => category.key === value)?.key ?? null,
                    page: 1,
                  })
                }
              />
            </div>
          )}
          <div className={styles.order}>
            <Select
              label={t('order.label')}
              labelHidden
              options={orderOptions}
              value={view.order}
              onValueChange={(value) => {
                if (isNoticeOrder(value)) show({ ...view, order: value, page: 1 });
              }}
            />
          </div>
          {unread === 0 ? null : (
            <Button
              type="button"
              variant={BUTTON_VARIANT.SECONDARY}
              busy={pending}
              onClick={() => run(() => markAllNotificationsReadAction())}
            >
              <CheckCheck className={styles.glyph} aria-hidden="true" />
              {tLists('markAll')}
            </Button>
          )}
        </div>
      </div>
      <RecordNotice notice={refusal} />
    </div>
  );
}

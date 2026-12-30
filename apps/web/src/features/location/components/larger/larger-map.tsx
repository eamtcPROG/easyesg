'use client';

import { DIALOG_SIZE, Dialog } from '@easyesg/ui';
import { useTranslations } from 'next-intl';
import { MAP_MESSAGES } from '../shared/location-messages';
import { LargerMapView, type LargerMapViewProps } from './larger-map-view';

/**
 * A site's map on its own (task 315; `design_spec.md` S-07 as amended 30 Dec 2026), titled by the site and its address,
 * over the whole screen on a phone.
 *
 * **A second drawing of the same place, not the card's moved here**: both follow the one answer, a move made here is made
 * at once, and *Done* only closes (`architecture.md` §12.5.6's task-315 row (6)).
 */
export function LargerMap(props: LargerMapViewProps) {
  const t = useTranslations(MAP_MESSAGES);
  const { site, onClose } = props;
  return (
    <Dialog
      open
      onClose={onClose}
      size={DIALOG_SIZE.CANVAS}
      title={site.title}
      description={site.address ?? undefined}
      closeLabel={t('close')}
    >
      <LargerMapView {...props} />
    </Dialog>
  );
}

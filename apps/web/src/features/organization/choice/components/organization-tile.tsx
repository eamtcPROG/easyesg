import { organizationMonogram } from '@easyesg/i18n';
import { Building2 } from 'lucide-react';
import { useLocale } from 'next-intl';
import styles from './choice.module.css';

/**
 * The square at the start of S-37's row (task 287): the organization's two letters, as the invitation's email draws them,
 * or a building for a name that holds no letter.
 *
 * **Decoration beside the name**, so it is hidden from assistive technology — read aloud, *G L* before *Grupul Lina* is
 * noise.
 */
export function OrganizationTile({ name }: { readonly name: string }) {
  const locale = useLocale();
  const letters = organizationMonogram({ name, locale });

  return (
    <span aria-hidden="true" className={styles.tile}>
      {letters === '' ? <Building2 className={styles.tileGlyph} /> : letters}
    </span>
  );
}

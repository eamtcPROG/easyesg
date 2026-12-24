import { Flame, Fuel, Zap, type LucideIcon } from 'lucide-react';
import { SOURCE_KIND, type SourceKind } from '../../tools/source-kind';
import styles from '../styles/line-card.module.css';

const ICON: Readonly<Record<SourceKind, LucideIcon>> = {
  [SOURCE_KIND.ELECTRICITY]: Zap,
  [SOURCE_KIND.VEHICLE]: Fuel,
  [SOURCE_KIND.FUEL]: Flame,
};

/** What a line's source is, at a glance down the page (task 291). Decoration: the source is named beside it. */
export function LineSourceIcon({ kind }: { readonly kind: SourceKind }) {
  const Icon = ICON[kind];
  return (
    <span className={styles.sourceIcon} aria-hidden="true">
      <Icon />
    </span>
  );
}

import { TextLink, type NavLinkComponent } from '@easyesg/ui';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import styles from './onward-link.module.css';

/**
 * A link that leads on from what it stands beneath — *Reporting periods ›*, *See the history ›* — as the design review
 * draws it in a side column and in a table's cell (task 288): the words, then a chevron.
 *
 * **The chevron takes the underline's place**, so colour is still never the only thing that says this is a link
 * (UX-102). It is decoration to a screen reader, which already says *link*.
 *
 * **In `shared/`** because the entity's, the period's and the organization's side columns all draw it.
 */
export function OnwardLink({
  href,
  label,
  linkComponent: LinkComponent = Link,
  children,
}: {
  readonly href: string;
  /** The accessible name where the words alone would not say which one — beginning with the words (WCAG 2.5.3). */
  readonly label?: string;
  /** A record with unsaved changes passes the link that asks first. */
  readonly linkComponent?: NavLinkComponent;
  readonly children: ReactNode;
}) {
  return (
    <TextLink asChild className={styles.onward}>
      <LinkComponent href={href} aria-label={label}>
        {children}
        <ChevronRight className={styles.chevron} aria-hidden="true" />
      </LinkComponent>
    </TextLink>
  );
}

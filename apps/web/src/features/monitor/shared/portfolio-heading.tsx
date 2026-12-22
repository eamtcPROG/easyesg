import type { ReactNode } from 'react';
import { OnwardLink } from '@/shared/onward-link';
import styles from './portfolio-heading.module.css';

/**
 * The heading of S-47 and S-48 (task 293; `design_spec.md` S-47, S-48): the title and the lede, and at the row's end the
 * way to the other of the two — how far each company is, and the figures they share — which is how a reader moves between
 * one question and the next about the same companies.
 *
 * **In `monitor/shared/` because both screens draw it**; nothing else of the domain has a sibling to lead to.
 */
export function PortfolioHeading({
  title,
  lede,
  sibling,
}: {
  readonly title: ReactNode;
  readonly lede: ReactNode;
  readonly sibling: { readonly href: string; readonly words: string };
}) {
  return (
    <div className={styles.heading}>
      <hgroup className={styles.words}>
        <h1 className={`t-heading-1 ${styles.title}`}>{title}</h1>
        <p className={`t-body ${styles.lede}`}>{lede}</p>
      </hgroup>
      <p className={`t-body ${styles.sibling}`}>
        <OnwardLink href={sibling.href}>{sibling.words}</OnwardLink>
      </p>
    </div>
  );
}

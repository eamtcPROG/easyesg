import { Drawing } from '../shared/drawing';
import type { MarketingDrawing } from '../shared/marketing-drawings';
import styles from './step-item.module.css';

/** One of the four steps: the leaf at it, the ground it stands on, which runs on into the next, and its name. */
export function StepItem({ drawing, name }: { readonly drawing: MarketingDrawing; readonly name: string }) {
  return (
    <li className={styles.step}>
      <Drawing drawing={drawing} className={styles.leaf} />
      <div className={styles.ground} />
      <h3 className={styles.name}>{name}</h3>
    </li>
  );
}

import '@fontsource/source-serif-4/400.css';
import '@fontsource/source-serif-4/600.css';
import { APPEARANCE } from '@easyesg/contracts';
import type { ReactNode } from 'react';
import { PublicFooter } from '@/shared/public-footer';
import { MarketingHeader } from '../header/marketing-header';
import styles from './marketing-frame.module.css';

/**
 * The marketing home's chrome (task 305): its own light band over the page and the public tier's footer beneath, on the
 * measure every band of the page reads.
 *
 * **The page is drawn in the light scheme for every reader** (`design_spec.md` S-29). Its pictures and the grounds they
 * stand on are one drawing, so there is no dark one to turn to; the hidden element is how the cascade is told
 * (`tokens.css`'s `[data-appearance]`), and it leaves with the page.
 *
 * **Not `shared/public-frame.tsx`**, which the help centre and the legal documents keep: those are read, and this one
 * introduces. The report's serif face is loaded here because the pictures of the report are the one thing set in it.
 */
export function MarketingFrame({ children }: { readonly children: ReactNode }) {
  return (
    <div className={styles.frame}>
      <div hidden data-appearance={APPEARANCE.LIGHT} />
      <MarketingHeader />
      {children}
      <PublicFooter />
    </div>
  );
}

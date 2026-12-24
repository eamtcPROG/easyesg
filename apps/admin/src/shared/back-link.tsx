import { TextLink } from '@easyesg/ui';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { ConsoleLink } from './console-link';

/**
 * The way back above a console page's title (task 294; `design_spec.md` §4.7): an arrow and where it leads. The
 * tenant's back bar carries a trail beside it; the console's side navigation already says where a page belongs.
 *
 * **In `shared/` on that folder's admission test**: a feature's page beneath another and the realm's own A-19 both open
 * on it, and it imports nothing from `features/`.
 */
export function BackLink({ href, children }: { readonly href: string; readonly children: ReactNode }) {
  return (
    <p className="t-body flex">
      <TextLink asChild className="inline-flex items-center gap-[var(--space-3)]">
        <ConsoleLink href={href}>
          <ArrowLeft aria-hidden="true" className="size-[16px] shrink-0" />
          {children}
        </ConsoleLink>
      </TextLink>
    </p>
  );
}

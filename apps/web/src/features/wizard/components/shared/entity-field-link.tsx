import type { MouseEvent, ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { isPlainClick } from '../../tools/plain-click';
import { useLeaveGuard } from './use-leave-guard';

/**
 * The way from the wizard to the entity's record: a finding on a field that record answers — the entity's IDNO, which no
 * step holds (task 210; FR-42 behaviour 6; `architecture.md` §12.5.6's task-210 row (2)) — lands on it, and since task 290
 * a question whose answer the record gave leads to the record itself.
 *
 * **It leaves the wizard as the exit does** (UX-37): with answers not yet sent, the reader is asked first, by the
 * dialogue the hook draws beside the link.
 *
 * A component of its own because the guard is a hook, which `FindingLink` may not call for one arm of three. No
 * directive: drawn inside the panel's section and a step's field, client boundaries already.
 *
 * **In `components/shared/` because two regions draw it**: the panel's finding, and the fields' own findings and site.
 */
export function EntityFieldLink({
  href,
  className,
  children,
}: {
  readonly href: string;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const { leave, guard } = useLeaveGuard();

  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!isPlainClick(event)) return;
    event.preventDefault();
    leave(href);
  };

  return (
    <>
      <Link href={href} className={className} onClick={onClick}>
        {children}
      </Link>
      {guard}
    </>
  );
}

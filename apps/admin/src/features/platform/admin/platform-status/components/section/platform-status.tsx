import { PlatformStatusSection } from '../record/section/platform-status-section';

/**
 * A-24 — The platform's status (task 233; `design_spec.md` §5.2 A-24). **The shell composes the screen's regions**
 * (`shell-composes-only`): the one record, which reads its own data and draws its own states.
 */
export function PlatformStatus() {
  return (
    <div className="flex flex-col gap-[var(--space-7)] p-[var(--space-6)]">
      <PlatformStatusSection />
    </div>
  );
}

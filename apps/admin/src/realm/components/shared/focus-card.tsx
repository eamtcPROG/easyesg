import { Panel } from '@easyesg/ui';
import type { ReactNode } from 'react';

/**
 * The one card of a signed-out console screen (task 294, as the design review's `A-01` and `A-20` boards draw it): the
 * realm's name over the title, what the screen asks, the step, and beneath it what the realm says about itself. In
 * `components/shared/` because A-01 and A-20 both stand on it: they share this anatomy and nothing else.
 *
 * **The realm's name comes before the title**, because the band above holds the wordmark alone: an operator reads whose
 * sign-in this is before typing a credential into it.
 *
 * **Its controls are 44px tall**, where the signed-in console's are 40: this is the one screen of the console that is all
 * form, and the boards give it the tenant sign-in's height.
 *
 * **The foot is in body ink, where the board has it muted**: muted on the sunken ground is under the 4.5:1 that text of
 * this size needs.
 */
export function FocusCard({
  kicker,
  title,
  lede,
  foot,
  children,
}: {
  readonly kicker: string;
  readonly title: string;
  readonly lede: ReactNode;
  readonly foot: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Panel className="overflow-hidden !rounded-[var(--radius-3)] [--button-block-size:44px] [--field-block-size:44px] [--panel-inset:0px]">
      <div className="flex flex-col gap-[var(--space-4)] px-[var(--space-8)] pt-[var(--space-8)]">
        <p className="[font:400_11px/16px_var(--font-mono)] tracking-[0.14em] text-[var(--accent-hover)] uppercase">
          {kicker}
        </p>
        <h1 className="[font:600_26px/32px_var(--font-text)] tracking-[-0.015em] text-[var(--text-default)]">{title}</h1>
        <p className="[font:400_15px/22px_var(--font-text)] [overflow-wrap:anywhere] text-[var(--text-body)]">{lede}</p>
      </div>
      <div className="flex flex-col gap-[var(--space-6)] px-[var(--space-8)] pt-[var(--space-7)] pb-[var(--space-8)]">
        {children}
      </div>
      <div className="t-caption flex flex-col gap-[var(--space-2)] border-t border-[var(--border-default)] bg-[var(--surface-sunken)] px-[var(--space-8)] py-[var(--space-6)] text-[var(--text-body)]">
        {foot}
      </div>
    </Panel>
  );
}

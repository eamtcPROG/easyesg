/** The list's *Add* button, which outlives every row of it. */
export const addRowId = (axis: string): string => `add-row-${axis}`;

/**
 * Sends a keyboard reader on once the row they were in is gone (WCAG 2.2 SC 2.4.3): to the list's *Add*, the one control
 * of the list still standing whichever row went. **Where the list is hidden with it** — *Show only what's left* over rows
 * all answered — to that switch, which brings it back.
 */
export function focusAfterRemoval({ within, axis }: { readonly within: HTMLElement | null; readonly axis: string }): void {
  const next =
    document.getElementById(addRowId(axis)) ?? within?.querySelector<HTMLElement>('[role="switch"]') ?? null;
  next?.focus();
}

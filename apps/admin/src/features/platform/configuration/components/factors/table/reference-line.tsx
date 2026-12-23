/** A reference's first line: it is a paragraph, which the opened row holds whole. */
export function ReferenceLine({ reference }: { readonly reference: string }) {
  return (
    <span title={reference} className="block truncate [font:400_14px/20px_var(--font-text)] text-[var(--text-muted)]">
      {reference}
    </span>
  );
}

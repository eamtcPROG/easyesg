/**
 * The letters that stand beside a colleague's name — the first of the name's first word and of its last, upper-cased in
 * the reader's language: *Ana Rusu* is `AR`, *Ana Maria Rusu* is `AR` too, as the account menu draws them.
 *
 * **From the one string the lists carry.** UX-137's monogram is made of the two stored parts and belongs to the account
 * that holds them; the people, a firm's and a monitoring organization's arrive as the display name derived from those
 * parts, given name first, so its two ends are what is left of them. A family name of two words shows its second.
 *
 * **Empty for an account that gave no name**, whose display name is its address (UX-137: an initial taken from an
 * address reads as a name the person did not give); the disc draws its glyph.
 */
export const personInitials = (input: { readonly name: string; readonly locale: string }): string => {
  if (input.name.includes('@')) return '';
  const words = input.name.split(/\s+/u).filter((word) => /^\p{L}/u.test(word));
  const ends = words.length > 1 ? [words[0], words.at(-1)] : words;
  return ends
    .map((word) => Array.from(word ?? '')[0] ?? '')
    .join('')
    .toLocaleUpperCase(input.locale);
};

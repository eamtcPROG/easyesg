/**
 * The two letters that stand for an organization where its name is drawn beside them: the first letter of each of the name's first two
 * words that begin with one, upper-cased in the reader's language — *Brutăria Lina SRL* is `BL`. UX-137's monogram
 * is a person's, from two stored name parts; an organization's name is one string, so its words stand in for the parts.
 * A name with no letter at all draws no monogram, and the caller shows the name alone.
 *
 * Here since task 287, when S-37's rows needed the letters an invitation's email had drawn since task 225: the api and
 * the browser both draw them, and one organization with two monograms is what a copy each would come to.
 */
export function organizationMonogram(input: { readonly name: string; readonly locale: string }): string {
  return input.name
    .split(/\s+/u)
    .flatMap((word) => /^\p{L}/u.exec(word)?.[0] ?? [])
    .slice(0, 2)
    .join('')
    .toLocaleUpperCase(input.locale);
}

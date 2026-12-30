/**
 * Where a town is, by its name (task 315) — one for every site in it, so a company with five sites in Bălți asks once. Its
 * own key and not the search's, which keeps nothing it is answered.
 */
export const townQueryKey = (town: string) => ['addresses', 'town', town] as const;

/**
 * The key of what a start date would pin (task 312). **By the day**, which is the whole of what decides it: two years
 * looked at in turn are two readings, and coming back to the first asks nothing again.
 */
export const periodVersionsQueryKey = (startsOn: string) => ['period-versions', startsOn] as const;

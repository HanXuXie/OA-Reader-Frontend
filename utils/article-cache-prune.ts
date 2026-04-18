export type CacheEntry = {
  key: string;
  cachedAt: number;
};

export type ArticleCachePruneOptions = {
  maxDayEntries: number;
  maxDetailEntries: number;
  reserveDaySlots?: number;
  reserveDetailSlots?: number;
};

function selectOverflowKeys(
  entries: CacheEntry[],
  maxEntries: number,
  reserveSlots: number
) {
  const keepCount = Math.max(0, maxEntries - reserveSlots);
  if (entries.length <= keepCount) {
    return [] as string[];
  }

  return entries
    .slice()
    .sort((a, b) => b.cachedAt - a.cachedAt)
    .slice(keepCount)
    .map((entry) => entry.key);
}

export function selectArticleCacheKeysToPrune(
  dayEntries: CacheEntry[],
  detailEntries: CacheEntry[],
  options: ArticleCachePruneOptions
) {
  const reserveDaySlots = options.reserveDaySlots ?? 0;
  const reserveDetailSlots = options.reserveDetailSlots ?? 0;

  return [
    ...selectOverflowKeys(dayEntries, options.maxDayEntries, reserveDaySlots),
    ...selectOverflowKeys(detailEntries, options.maxDetailEntries, reserveDetailSlots),
  ];
}

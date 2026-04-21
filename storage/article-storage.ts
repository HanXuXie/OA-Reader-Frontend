import type { Article, ArticleDetail } from '@/types/article';
import {
  getAllKeys,
  getItem,
  multiGet,
  multiRemove,
  removeItem,
  setItem,
} from '@/storage/universal-storage';
import {
  selectArticleCacheKeysToPrune,
  type CacheEntry,
} from '@/utils/article-cache-prune';
import {
  getLocalDateKey,
} from '@/utils/article-filter-cache';

const DAY_KEY_PREFIX = 'articles.day.';
const DETAIL_KEY_PREFIX = 'articles.detail.';
const PAGINATION_KEY = 'articles.pagination.state';
const MAX_DAY_CACHE_ENTRIES = 7;
const MAX_DETAIL_CACHE_ENTRIES = 40;

type CachedDay = {
  date: string;
  cached_at: number;
  articles: Article[];
};

type CachedDetail = {
  cached_at: number;
  published_on?: string;
  detail: ArticleDetail;
};

/** 分页状态存储 */
export type PaginationState = {
  next_before_date: string | null;
  next_before_id: number | null;
  has_more: boolean;
  updated_at: number;
};

export function getTodayDateString() {
  return getLocalDateKey();
}

function dayKey(dateStr: string) {
  return `${DAY_KEY_PREFIX}${dateStr}`;
}

function detailKey(id: number) {
  return `${DETAIL_KEY_PREFIX}${id}`;
}

function parseCacheEntry(
  key: string,
  raw: string | null,
  invalidKeys: Set<string>
): CacheEntry | null {
  if (!raw) {
    invalidKeys.add(key);
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as { cached_at?: unknown };
    const cachedAt = typeof parsed.cached_at === 'number' ? parsed.cached_at : Number.NaN;
    if (!Number.isFinite(cachedAt)) {
      invalidKeys.add(key);
      return null;
    }
    return { key, cachedAt };
  } catch {
    invalidKeys.add(key);
    return null;
  }
}

/** 获取分页状态 */
export async function getPaginationState(): Promise<PaginationState | null> {
  const raw = await getItem(PAGINATION_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as PaginationState;
  } catch {
    return null;
  }
}

/** 保存分页状态 */
export async function setPaginationState(state: PaginationState) {
  await setItem(
    PAGINATION_KEY,
    JSON.stringify({ ...state, updated_at: Date.now() })
  );
}

/** 清除分页状态 */
export async function clearPaginationState() {
  await removeItem(PAGINATION_KEY);
}

export async function pruneArticleCache(options?: {
  reserveDaySlots?: number;
  reserveDetailSlots?: number;
}) {
  const keys = await getAllKeys();
  const dayKeys = keys.filter((key) => key.startsWith(DAY_KEY_PREFIX));
  const detailKeys = keys.filter((key) => key.startsWith(DETAIL_KEY_PREFIX));

  const invalidKeys = new Set<string>();
  const dayEntries: CacheEntry[] = [];
  const detailEntries: CacheEntry[] = [];

  if (dayKeys.length > 0) {
    const pairs = await multiGet(dayKeys);
    pairs.forEach(([key, raw]) => {
      if (!key) {
        return;
      }
      const dateStr = key.slice(DAY_KEY_PREFIX.length);
      if (Number.isNaN(new Date(dateStr).getTime())) {
        invalidKeys.add(key);
        return;
      }
      const entry = parseCacheEntry(key, raw, invalidKeys);
      if (entry) {
        dayEntries.push(entry);
      }
    });
  }

  if (detailKeys.length > 0) {
    const pairs = await multiGet(detailKeys);
    pairs.forEach(([key, raw]) => {
      if (!key) {
        return;
      }
      const entry = parseCacheEntry(key, raw, invalidKeys);
      if (entry) {
        detailEntries.push(entry);
      }
    });
  }

  const overflowKeys = selectArticleCacheKeysToPrune(dayEntries, detailEntries, {
    maxDayEntries: MAX_DAY_CACHE_ENTRIES,
    maxDetailEntries: MAX_DETAIL_CACHE_ENTRIES,
    reserveDaySlots: options?.reserveDaySlots,
    reserveDetailSlots: options?.reserveDetailSlots,
  });

  const keysToRemove = Array.from(new Set([...invalidKeys, ...overflowKeys]));
  if (keysToRemove.length > 0) {
    await multiRemove(keysToRemove);
  }
}

export async function getCachedArticlesByDate(dateStr: string) {
  const key = dayKey(dateStr);
  const raw = await getItem(key);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as CachedDay;
    return parsed.articles;
  } catch {
    await removeItem(key);
    return null;
  }
}

export async function setCachedArticlesByDate(dateStr: string, articles: Article[]) {
  await pruneArticleCache({ reserveDaySlots: 1 });
  const payload: CachedDay = {
    date: dateStr,
    cached_at: Date.now(),
    articles,
  };
  await setItem(dayKey(dateStr), JSON.stringify(payload));
}

export async function getCachedArticleDetail(id: number) {
  const key = detailKey(id);
  const raw = await getItem(key);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as CachedDetail;
    return parsed.detail;
  } catch {
    await removeItem(key);
    return null;
  }
}

export async function setCachedArticleDetail(detail: ArticleDetail) {
  if (!detail?.id) {
    return;
  }
  await pruneArticleCache({ reserveDetailSlots: 1 });
  const payload: CachedDetail = {
    cached_at: Date.now(),
    published_on: detail.published_on,
    detail,
  };
  await setItem(detailKey(detail.id), JSON.stringify(payload));
}

export async function clearAllArticleCache() {
  const keys = await getAllKeys();
  const articleKeys = keys.filter(
    (key) => key.startsWith(DAY_KEY_PREFIX) || key.startsWith(DETAIL_KEY_PREFIX)
  );
  if (articleKeys.length > 0) {
    await multiRemove(articleKeys);
  }
}

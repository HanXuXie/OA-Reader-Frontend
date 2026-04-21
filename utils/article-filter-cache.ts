import type { Article } from '@/types/article';

function normalizeUnit(unit?: string) {
  const trimmed = unit?.trim();
  return trimmed ? trimmed : null;
}

export function getLocalDateKey(date: Date = new Date()) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getArticleSortTime(article: Article) {
  const raw = article.created_at || article.published_on;
  if (!raw) {
    return 0;
  }
  const timestamp = Date.parse(raw);
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

export function getArticleDateKey(article: Article) {
  const raw = article.published_on || article.created_at;
  if (!raw) {
    return null;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return getLocalDateKey(date);
}

export function sortArticlesByDateDesc(list: Article[]) {
  return list.slice().sort((a, b) => getArticleSortTime(b) - getArticleSortTime(a));
}

export function mergeArticlesIntoDateCache(cache: Map<string, Article[]>, articles: Article[]) {
  const buckets = new Map<string, Map<number, Article>>();

  articles.forEach((article) => {
    if (!article?.id) {
      return;
    }
    const dateKey = getArticleDateKey(article);
    if (!dateKey) {
      return;
    }
    const bucket = buckets.get(dateKey) ?? new Map<number, Article>();
    bucket.set(article.id, article);
    buckets.set(dateKey, bucket);
  });

  buckets.forEach((incomingBucket, dateKey) => {
    const current = cache.get(dateKey) ?? [];
    const merged = new Map<number, Article>();
    current.forEach((article) => {
      const articleDateKey = getArticleDateKey(article);
      if (!article?.id || articleDateKey !== dateKey) {
        return;
      }
      merged.set(article.id, article);
    });
    incomingBucket.forEach((article, articleId) => {
      merged.set(articleId, article);
    });
    cache.set(dateKey, sortArticlesByDateDesc(Array.from(merged.values())));
  });
}

export function buildArticlesFromDateCache(
  rangeKeys: string[],
  unit: string | null,
  cache: Map<string, Article[]>
) {
  const list: Article[] = [];
  const seen = new Set<number>();

  rangeKeys.forEach((dateKey) => {
    const bucket = cache.get(dateKey) ?? [];
    bucket.forEach((article) => {
      if (!article?.id) {
        return;
      }
      if (getArticleDateKey(article) !== dateKey) {
        return;
      }
      if (unit) {
        const normalized = normalizeUnit(article.unit);
        if (normalized !== unit) {
          return;
        }
      }
      if (seen.has(article.id)) {
        return;
      }
      seen.add(article.id);
      list.push(article);
    });
  });

  return sortArticlesByDateDesc(list);
}

export function countArticlesFromDateCache(
  rangeKeys: string[],
  unit: string | null,
  cache: Map<string, Article[]>
) {
  const seen = new Set<number>();
  let count = 0;

  rangeKeys.forEach((dateKey) => {
    const bucket = cache.get(dateKey) ?? [];
    bucket.forEach((article) => {
      if (!article?.id) {
        return;
      }
      if (getArticleDateKey(article) !== dateKey) {
        return;
      }
      if (unit) {
        const normalized = normalizeUnit(article.unit);
        if (normalized !== unit) {
          return;
        }
      }
      if (seen.has(article.id)) {
        return;
      }
      seen.add(article.id);
      count += 1;
    });
  });

  return count;
}

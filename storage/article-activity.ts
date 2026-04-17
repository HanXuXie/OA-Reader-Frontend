import type { Article } from '@/types/article';

const FAVORITES_KEY = 'articles.favorites.v1';
const HISTORY_KEY = 'articles.history.v1';
const HISTORY_LIMIT = 100;
const FAVORITES_LIMIT = 200;

export type StoredArticleEntry = Article & {
  saved_at?: number;
};

type StoredArticlePayload = {
  updated_at: number;
  items: StoredArticleEntry[];
};

type ActivityListener = () => void;

const listeners = new Set<ActivityListener>();

function sanitizeArticle(article: Article, savedAt?: number): StoredArticleEntry {
  return {
    id: article.id,
    title: article.title,
    unit: article.unit,
    link: article.link,
    published_on: article.published_on,
    created_at: article.created_at,
    summary: article.summary,
    attachments: article.attachments ?? null,
    saved_at: savedAt,
  };
}

export function upsertArticleEntry(
  entries: StoredArticleEntry[],
  article: Article,
  savedAt: number,
  limit: number
) {
  const nextEntry = sanitizeArticle(article, savedAt);
  const deduped = entries.filter((item) => item.id !== article.id);
  return [nextEntry, ...deduped].slice(0, Math.max(limit, 0));
}

export function removeArticleEntry(entries: StoredArticleEntry[], articleId: number) {
  return entries.filter((item) => item.id !== articleId);
}

export function toggleArticleEntry(
  entries: StoredArticleEntry[],
  article: Article,
  savedAt: number,
  limit: number = FAVORITES_LIMIT
) {
  const exists = entries.some((item) => item.id === article.id);
  if (exists) {
    return {
      active: false,
      items: removeArticleEntry(entries, article.id),
    };
  }

  return {
    active: true,
    items: upsertArticleEntry(entries, article, savedAt, limit),
  };
}

async function getStorageModule() {
  return await import('./universal-storage');
}

async function readEntries(key: string): Promise<StoredArticleEntry[]> {
  const storage = await getStorageModule();
  const raw = await storage.getItem(key);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw) as StoredArticlePayload;
    if (!Array.isArray(parsed.items)) {
      return [];
    }
    return parsed.items.filter(
      (item): item is StoredArticleEntry =>
        !!item &&
        typeof item === 'object' &&
        typeof item.id === 'number' &&
        typeof item.title === 'string'
    );
  } catch {
    await storage.removeItem(key);
    return [];
  }
}

async function writeEntries(key: string, items: StoredArticleEntry[]) {
  const storage = await getStorageModule();
  const payload: StoredArticlePayload = {
    updated_at: Date.now(),
    items,
  };
  await storage.setItem(key, JSON.stringify(payload));
  notifyListeners();
}

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch (error) {
      console.error('Failed to notify article activity listener:', error);
    }
  });
}

export function subscribeArticleActivity(listener: ActivityListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function getFavoriteArticles() {
  return await readEntries(FAVORITES_KEY);
}

export async function getHistoryArticles() {
  return await readEntries(HISTORY_KEY);
}

export async function getFavoriteArticleIds() {
  const entries = await getFavoriteArticles();
  return entries.reduce<Record<number, boolean>>((acc, item) => {
    acc[item.id] = true;
    return acc;
  }, {});
}

export async function getHistoryArticleIds() {
  const entries = await getHistoryArticles();
  return entries.reduce<Record<number, boolean>>((acc, item) => {
    acc[item.id] = true;
    return acc;
  }, {});
}

export async function isArticleFavorited(articleId: number) {
  const ids = await getFavoriteArticleIds();
  return !!ids[articleId];
}

export async function toggleFavoriteArticle(article: Article) {
  const entries = await getFavoriteArticles();
  const next = toggleArticleEntry(entries, article, Date.now(), FAVORITES_LIMIT);
  await writeEntries(FAVORITES_KEY, next.items);
  return next.active;
}

export async function removeFavoriteArticle(articleId: number) {
  const entries = await getFavoriteArticles();
  await writeEntries(FAVORITES_KEY, removeArticleEntry(entries, articleId));
}

export async function addArticleToHistory(article: Article) {
  const entries = await getHistoryArticles();
  const next = upsertArticleEntry(entries, article, Date.now(), HISTORY_LIMIT);
  await writeEntries(HISTORY_KEY, next);
}

export async function clearArticleHistory() {
  const storage = await getStorageModule();
  await storage.removeItem(HISTORY_KEY);
  notifyListeners();
}

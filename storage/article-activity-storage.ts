import type { LocalArticleActivitySnapshot } from '@/hooks/article-activity-logic';
import { removeItem, getItem, setItem } from '@/storage/universal-storage';

const ARTICLE_ACTIVITY_STORAGE_KEY = 'article_activity.local.v1';

function emptySnapshot(): LocalArticleActivitySnapshot {
  return {
    favoriteArticles: [],
    historyArticles: [],
    pendingFavoriteMutations: {},
  };
}

export async function getStoredArticleActivity(): Promise<LocalArticleActivitySnapshot> {
  const raw = await getItem(ARTICLE_ACTIVITY_STORAGE_KEY);
  if (!raw) {
    return emptySnapshot();
  }

  try {
    const parsed = JSON.parse(raw) as Partial<LocalArticleActivitySnapshot> | null;
    return {
      favoriteArticles: Array.isArray(parsed?.favoriteArticles) ? parsed.favoriteArticles : [],
      historyArticles: Array.isArray(parsed?.historyArticles) ? parsed.historyArticles : [],
      pendingFavoriteMutations:
        parsed?.pendingFavoriteMutations && typeof parsed.pendingFavoriteMutations === 'object'
          ? parsed.pendingFavoriteMutations
          : {},
    };
  } catch {
    await removeItem(ARTICLE_ACTIVITY_STORAGE_KEY);
    return emptySnapshot();
  }
}

export async function setStoredArticleActivity(snapshot: LocalArticleActivitySnapshot) {
  await setItem(ARTICLE_ACTIVITY_STORAGE_KEY, JSON.stringify(snapshot));
}

export async function clearStoredArticleActivity() {
  await removeItem(ARTICLE_ACTIVITY_STORAGE_KEY);
}

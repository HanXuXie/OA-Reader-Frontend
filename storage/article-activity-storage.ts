import type { LocalArticleActivitySnapshot } from '@/hooks/article-activity-logic';
import { getUserProfile } from '@/storage/auth-storage';
import {
  buildArticleActivityStorageKey,
  resolveArticleActivityStorageScope,
} from '@/storage/article-activity-scope';
import { removeItem, getItem, setItem } from '@/storage/universal-storage';

async function getArticleActivityStorageKey() {
  const profile = await getUserProfile();
  return buildArticleActivityStorageKey(resolveArticleActivityStorageScope(profile));
}

function emptySnapshot(): LocalArticleActivitySnapshot {
  return {
    favoriteArticles: [],
    historyArticles: [],
    pendingFavoriteMutations: {},
  };
}

export async function getStoredArticleActivity(): Promise<LocalArticleActivitySnapshot> {
  const raw = await getItem(await getArticleActivityStorageKey());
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
    await removeItem(await getArticleActivityStorageKey());
    return emptySnapshot();
  }
}

export async function setStoredArticleActivity(snapshot: LocalArticleActivitySnapshot) {
  await setItem(await getArticleActivityStorageKey(), JSON.stringify(snapshot));
}

export async function clearStoredArticleActivity() {
  await removeItem(await getArticleActivityStorageKey());
}

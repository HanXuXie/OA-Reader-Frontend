import { useCallback, useEffect, useSyncExternalStore } from 'react';

import {
  addFavoriteArticle,
  fetchFavoriteArticles,
  removeFavoriteArticle,
} from '@/services/article-activity';
import {
  ARTICLE_ACTIVITY_FETCH_LIMIT,
  applyClearHistoryMutation,
  applyFavoriteMutation,
  applyFavoriteServerSnapshot,
  applyFavoriteSyncSuccess,
  applyHistoryMutation,
  applyHydratedLocalArticleActivity,
  buildLocalArticleActivitySnapshot,
  emptyArticleActivityState,
  hasPendingFavoriteMutations,
  shouldAutoSyncFavoriteActivity,
  type ArticleActivityState,
} from '@/hooks/article-activity-logic';
import { useAuthToken } from '@/hooks/use-auth-token';
import { getUserProfile, subscribeUserProfile } from '@/storage/auth-storage';
import { resolveArticleActivityStorageScope } from '@/storage/article-activity-scope';
import {
  clearStoredArticleActivity,
  getStoredArticleActivity,
  setStoredArticleActivity,
} from '@/storage/article-activity-storage';
import type { Article } from '@/types/article';

type ArticleActivityResult<T = void> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const listeners = new Set<() => void>();

let activityState: ArticleActivityState = emptyArticleActivityState;
let activeToken: string | null = null;
let loadedToken: string | null = null;
let activityVersion = 0;
let loadRequestVersion = 0;
let localHydrationPromise: Promise<ArticleActivityState> | null = null;
let favoriteSyncPromise: Promise<boolean> | null = null;
let mutationSequence = 0;
let activeStorageScope: string | null = null;

function publishActivityState(nextState: ArticleActivityState) {
  activityState = nextState;
  listeners.forEach((listener) => {
    try {
      listener();
    } catch (error) {
      console.error('Article activity listener error:', error);
    }
  });
}

function updateActivityState(updater: (prev: ArticleActivityState) => ArticleActivityState) {
  publishActivityState(updater(activityState));
}

function nextMutationUpdatedAt() {
  mutationSequence += 1;
  return Date.now() * 1000 + mutationSequence;
}

function toErrorMessage(error: unknown) {
  const rawMessage = error instanceof Error ? error.message.trim() : '';
  const normalizedMessage = rawMessage.toLowerCase();

  if (!rawMessage) {
    return 'OA 收藏同步暂时不可用，当前已保留本地状态，可稍后重试同步。';
  }
  if (
    normalizedMessage.includes('network request failed') ||
    normalizedMessage.includes('failed to fetch')
  ) {
    return '当前无法连接收藏服务，已先保留本地收藏状态，待网络恢复后可重新同步。';
  }
  if (normalizedMessage.includes('401') || normalizedMessage.includes('unauthorized')) {
    return '登录状态已失效，本地收藏状态仍会保留，请重新登录后再同步。';
  }
  if (normalizedMessage.includes('404')) {
    return '当前后端未部署收藏接口，本地收藏仍可使用，待后端更新后可继续同步。';
  }
  return rawMessage;
}

function setActivityError(error: unknown) {
  const message = toErrorMessage(error);
  updateActivityState((prev) => ({
    ...prev,
    isLoading: false,
    error: message,
  }));
  return message;
}

async function persistActivityState(state: ArticleActivityState = activityState) {
  await setStoredArticleActivity(buildLocalArticleActivitySnapshot(state));
}

async function ensureLocalArticleActivityHydrated() {
  if (activityState.isLoaded) {
    return activityState;
  }
  if (localHydrationPromise) {
    return await localHydrationPromise;
  }

  const hydrateVersion = activityVersion;
  localHydrationPromise = (async () => {
    const storedSnapshot = await getStoredArticleActivity();

    if (hydrateVersion !== activityVersion) {
      return activityState;
    }

    const nextState = applyHydratedLocalArticleActivity(storedSnapshot);
    publishActivityState(nextState);
    return nextState;
  })().finally(() => {
    localHydrationPromise = null;
  });

  return await localHydrationPromise;
}

async function flushPendingFavoriteMutations(token: string) {
  await ensureLocalArticleActivityHydrated();

  while (activeToken === token) {
    const pendingMutations = Object.values(getArticleActivitySnapshot().pendingFavoriteMutations)
      .slice()
      .sort((left, right) => left.updatedAt - right.updatedAt);

    if (pendingMutations.length === 0) {
      return true;
    }

    const [mutation] = pendingMutations;

    try {
      if (mutation.desired) {
        await addFavoriteArticle(token, mutation.article.id);
      } else {
        await removeFavoriteArticle(token, mutation.article.id);
      }
    } catch (error) {
      if (activeToken === token) {
        setActivityError(error);
      }
      return false;
    }

    if (activeToken !== token) {
      return true;
    }

    const nextState = applyFavoriteSyncSuccess({
      state: getArticleActivitySnapshot(),
      articleId: mutation.article.id,
      updatedAt: mutation.updatedAt,
    });

    if (nextState !== getArticleActivitySnapshot()) {
      publishActivityState(nextState);
      await persistActivityState(nextState);
    }
  }

  return true;
}

function scheduleFavoriteSync(token: string): Promise<boolean> {
  if (favoriteSyncPromise) {
    return favoriteSyncPromise;
  }

  favoriteSyncPromise = flushPendingFavoriteMutations(token)
    .then(async (completedAll) => {
      favoriteSyncPromise = null;

      if (
        completedAll &&
        activeToken === token &&
        hasPendingFavoriteMutations(getArticleActivitySnapshot())
      ) {
        return await scheduleFavoriteSync(token);
      }

      return completedAll;
    })
    .catch((error) => {
      favoriteSyncPromise = null;
      if (activeToken === token) {
        setActivityError(error);
      }
      return false;
    });

  return favoriteSyncPromise;
}

async function loadFavoriteActivity(token: string, force = false) {
  await ensureLocalArticleActivityHydrated();

  if (!force && activityState.isLoading) {
    return activityState;
  }

  const requestVersion = loadRequestVersion + 1;
  loadRequestVersion = requestVersion;
  loadedToken = token;

  updateActivityState((prev) => ({
    ...prev,
    isLoading: true,
    error: null,
  }));

  try {
    const favoritesResponse = await fetchFavoriteArticles(token, ARTICLE_ACTIVITY_FETCH_LIMIT);

    if (loadRequestVersion !== requestVersion || activeToken !== token) {
      return getArticleActivitySnapshot();
    }

    const nextState = applyFavoriteServerSnapshot({
      state: getArticleActivitySnapshot(),
      favoriteArticles: favoritesResponse.articles,
    });

    publishActivityState(nextState);
    await persistActivityState(nextState);

    if (hasPendingFavoriteMutations(nextState)) {
      void scheduleFavoriteSync(token);
    }

    return nextState;
  } catch (error) {
    if (loadRequestVersion !== requestVersion || activeToken !== token) {
      return getArticleActivitySnapshot();
    }
    setActivityError(error);
    return getArticleActivitySnapshot();
  }
}

export function subscribeArticleActivity(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getArticleActivitySnapshot() {
  return activityState;
}

export function resetArticleActivity() {
  activityVersion += 1;
  activeToken = null;
  loadedToken = null;
  loadRequestVersion += 1;
  localHydrationPromise = null;
  favoriteSyncPromise = null;
  activeStorageScope = null;
  publishActivityState(emptyArticleActivityState);
}

export async function clearPersistedArticleActivity() {
  await clearStoredArticleActivity();
}

export function useArticleActivity() {
  const token = useAuthToken();
  const state = useSyncExternalStore(
    subscribeArticleActivity,
    getArticleActivitySnapshot,
    getArticleActivitySnapshot
  );

  useEffect(() => {
    let cancelled = false;

    const syncStorageScope = async () => {
      const nextScope = resolveArticleActivityStorageScope(await getUserProfile());
      if (cancelled) {
        return;
      }
      if (activeStorageScope === null) {
        activeStorageScope = nextScope;
        return;
      }
      if (activeStorageScope !== nextScope) {
        activeStorageScope = nextScope;
        resetArticleActivity();
        activeStorageScope = nextScope;
      }
    };

    void syncStorageScope();
    const unsubscribe = subscribeUserProfile(() => {
      void syncStorageScope();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    activeToken = token ?? null;

    let cancelled = false;

    void ensureLocalArticleActivityHydrated().then(() => {
      if (cancelled || !token) {
        return;
      }

      const snapshot = getArticleActivitySnapshot();
      if (
        shouldAutoSyncFavoriteActivity({
          token,
          loadedToken,
          state: snapshot,
          isSyncingFavorites: snapshot.isLoading || !!favoriteSyncPromise,
        })
      ) {
        void loadFavoriteActivity(token, loadedToken !== token);
        return;
      }

      if (!snapshot.error && hasPendingFavoriteMutations(snapshot)) {
        void scheduleFavoriteSync(token);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [state, token]);

  const reload = useCallback(async () => {
    await ensureLocalArticleActivityHydrated();

    if (!token) {
      return getArticleActivitySnapshot();
    }

    return await loadFavoriteActivity(token, true);
  }, [token]);

  const toggleFavorite = useCallback(
    async (article: Article): Promise<ArticleActivityResult<boolean>> => {
      try {
        await ensureLocalArticleActivityHydrated();

        const isFavorited = !!getArticleActivitySnapshot().favoriteIds[article.id];
        const nextState = applyFavoriteMutation({
          state: getArticleActivitySnapshot(),
          article,
          nextIsFavorited: !isFavorited,
          updatedAt: nextMutationUpdatedAt(),
        });

        publishActivityState(nextState);
        await persistActivityState(nextState);

        if (token) {
          void scheduleFavoriteSync(token);
        }

        return {
          ok: true,
          value: !isFavorited,
        };
      } catch (error) {
        return {
          ok: false,
          error: toErrorMessage(error),
        };
      }
    },
    [token]
  );

  const addHistory = useCallback(
    async (article: Article): Promise<ArticleActivityResult<void>> => {
      try {
        await ensureLocalArticleActivityHydrated();

        const nextState = applyHistoryMutation({
          state: getArticleActivitySnapshot(),
          article,
        });

        publishActivityState(nextState);
        await persistActivityState(nextState);

        return { ok: true, value: undefined };
      } catch (error) {
        return {
          ok: false,
          error: toErrorMessage(error),
        };
      }
    },
    []
  );

  const clearHistory = useCallback(async (): Promise<ArticleActivityResult<void>> => {
    try {
      await ensureLocalArticleActivityHydrated();

      const nextState = applyClearHistoryMutation(getArticleActivitySnapshot());
      publishActivityState(nextState);
      await persistActivityState(nextState);

      return { ok: true, value: undefined };
    } catch (error) {
      return {
        ok: false,
        error: toErrorMessage(error),
      };
    }
  }, []);

  return {
    ...state,
    reload,
    toggleFavorite,
    addHistory,
    clearHistory,
  };
}

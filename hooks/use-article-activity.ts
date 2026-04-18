import { useCallback, useEffect, useSyncExternalStore } from 'react';

import {
  addFavoriteArticle,
  clearArticleHistory as clearArticleHistoryRequest,
  fetchFavoriteArticles,
  fetchHistoryArticles,
  recordArticleHistory,
  removeFavoriteArticle,
} from '@/services/article-activity';
import {
  ARTICLE_ACTIVITY_FETCH_LIMIT,
  applyClearHistoryMutation,
  applyFavoriteMutation,
  applyHistoryMutation,
  applyLoadedArticleActivity,
  emptyArticleActivityState,
  shouldAutoLoadArticleActivity,
  type ArticleActivityState,
} from '@/hooks/article-activity-logic';
import { useAuthToken } from '@/hooks/use-auth-token';
import type { Article } from '@/types/article';

type ArticleActivityResult<T = void> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const listeners = new Set<() => void>();

let activityState: ArticleActivityState = emptyArticleActivityState;
let loadedToken: string | null = null;
let loadRequestVersion = 0;
const pendingFavoriteArticleIds = new Set<number>();
const pendingHistoryArticleIds = new Set<number>();
let clearHistoryPending = false;

function hasPendingActivityMutation() {
  return (
    pendingFavoriteArticleIds.size > 0 ||
    pendingHistoryArticleIds.size > 0 ||
    clearHistoryPending
  );
}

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

function toErrorMessage(error: unknown) {
  const rawMessage = error instanceof Error ? error.message.trim() : '';
  const normalizedMessage = rawMessage.toLowerCase();

  if (!rawMessage) {
    return '\u004f\u0041\u0020\u6536\u85cf\u4e0e\u5386\u53f2\u670d\u52a1\u6682\u65f6\u4e0d\u53ef\u7528\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002';
  }
  if (
    normalizedMessage.includes('network request failed') ||
    normalizedMessage.includes('failed to fetch')
  ) {
    return '\u65e0\u6cd5\u8fde\u63a5\u6536\u85cf\u4e0e\u5386\u53f2\u670d\u52a1\uff0c\u8bf7\u786e\u8ba4\u540e\u7aef\u5df2\u542f\u52a8\uff0c\u4e14\u5f53\u524d\u0041\u0050\u0050\u6307\u5411\u4e86\u6b63\u786e\u7684\u0041\u0050\u0049\u5730\u5740\u3002';
  }
  if (normalizedMessage.includes('401') || normalizedMessage.includes('unauthorized')) {
    return '\u767b\u5f55\u72b6\u6001\u5df2\u5931\u6548\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u518d\u8bd5\u3002';
  }
  if (normalizedMessage.includes('404')) {
    return '\u5f53\u524d\u540e\u7aef\u8fd8\u6ca1\u6709\u90e8\u7f72\u6536\u85cf\u4e0e\u5386\u53f2\u63a5\u53e3\uff0c\u8bf7\u542f\u52a8\u6216\u90e8\u7f72\u6700\u65b0\u7248\u540e\u7aef\u540e\u91cd\u8bd5\u3002';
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

function invalidateActivityLoad() {
  loadRequestVersion += 1;
  if (activityState.isLoading) {
    updateActivityState((prev) => ({
      ...prev,
      isLoading: false,
    }));
  }
}

async function loadArticleActivity(token: string, force = false) {
  if (!force && activityState.isLoaded) {
    return activityState;
  }

  const requestVersion = loadRequestVersion + 1;
  loadRequestVersion = requestVersion;

  updateActivityState((prev) => ({
    ...prev,
    isLoading: true,
    error: null,
  }));

  try {
    const [favoritesResponse, historyResponse] = await Promise.all([
      fetchFavoriteArticles(token, ARTICLE_ACTIVITY_FETCH_LIMIT),
      fetchHistoryArticles(token, ARTICLE_ACTIVITY_FETCH_LIMIT),
    ]);

    if (loadRequestVersion !== requestVersion || loadedToken !== token) {
      return getArticleActivitySnapshot();
    }

    publishActivityState(
      applyLoadedArticleActivity({
        favorites: favoritesResponse.articles,
        favoriteCount: favoritesResponse.total,
        history: historyResponse.articles,
        historyCount: historyResponse.total,
      })
    );
    return activityState;
  } catch (error) {
    if (loadRequestVersion !== requestVersion || loadedToken !== token) {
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
  loadedToken = null;
  loadRequestVersion += 1;
  pendingFavoriteArticleIds.clear();
  pendingHistoryArticleIds.clear();
  clearHistoryPending = false;
  publishActivityState(emptyArticleActivityState);
}

export function useArticleActivity() {
  const token = useAuthToken();
  const state = useSyncExternalStore(
    subscribeArticleActivity,
    getArticleActivitySnapshot,
    getArticleActivitySnapshot
  );

  useEffect(() => {
    if (!token) {
      if (state.isLoaded || state.isLoading || loadedToken) {
        resetArticleActivity();
      }
      return;
    }

    const tokenChanged = loadedToken !== token;
    if (
      shouldAutoLoadArticleActivity({
        token,
        loadedToken,
        state,
        hasPendingMutation: hasPendingActivityMutation(),
      })
    ) {
      loadedToken = token;
      void loadArticleActivity(token, tokenChanged);
    }
  }, [state.error, state.isLoaded, state.isLoading, token]);

  const reload = useCallback(async () => {
    if (!token) {
      resetArticleActivity();
      return getArticleActivitySnapshot();
    }

    loadedToken = token;
    return await loadArticleActivity(token, true);
  }, [token]);

  const toggleFavorite = useCallback(
    async (article: Article): Promise<ArticleActivityResult<boolean>> => {
      if (!token) {
        return {
          ok: false,
          error: '\u8bf7\u5148\u767b\u5f55\u540e\u518d\u4f7f\u7528\u6536\u85cf\u529f\u80fd\u3002',
        };
      }

      if (pendingFavoriteArticleIds.has(article.id)) {
        return {
          ok: true,
          value: !!getArticleActivitySnapshot().favoriteIds[article.id],
        };
      }

      pendingFavoriteArticleIds.add(article.id);
      invalidateActivityLoad();

      try {
        const isFavorited = !!getArticleActivitySnapshot().favoriteIds[article.id];
        if (isFavorited) {
          await removeFavoriteArticle(token, article.id);
        } else {
          await addFavoriteArticle(token, article.id);
        }

        if (loadedToken !== token) {
          return {
            ok: true,
            value: !!getArticleActivitySnapshot().favoriteIds[article.id],
          };
        }

        updateActivityState((prev) => ({
          ...applyFavoriteMutation({
            state: prev,
            article,
            nextIsFavorited: !isFavorited,
          }),
          error: null,
        }));
        return { ok: true, value: !isFavorited };
      } catch (error) {
        if (loadedToken !== token) {
          return {
            ok: true,
            value: !!getArticleActivitySnapshot().favoriteIds[article.id],
          };
        }
        return { ok: false, error: setActivityError(error) };
      } finally {
        pendingFavoriteArticleIds.delete(article.id);
      }
    },
    [token]
  );

  const addHistory = useCallback(
    async (article: Article): Promise<ArticleActivityResult<void>> => {
      if (!token) {
        return {
          ok: false,
          error: '\u8bf7\u5148\u767b\u5f55\u540e\u518d\u8bb0\u5f55\u6d4f\u89c8\u8bb0\u5f55\u3002',
        };
      }

      if (pendingHistoryArticleIds.has(article.id)) {
        return { ok: true, value: undefined };
      }

      pendingHistoryArticleIds.add(article.id);
      invalidateActivityLoad();

      try {
        await recordArticleHistory(token, article.id);
        if (loadedToken !== token) {
          return { ok: true, value: undefined };
        }
        updateActivityState((prev) => ({
          ...applyHistoryMutation({
            state: prev,
            article,
          }),
          error: null,
        }));
        return { ok: true, value: undefined };
      } catch (error) {
        if (loadedToken !== token) {
          return { ok: true, value: undefined };
        }
        return { ok: false, error: setActivityError(error) };
      } finally {
        pendingHistoryArticleIds.delete(article.id);
      }
    },
    [token]
  );

  const clearHistory = useCallback(async (): Promise<ArticleActivityResult<void>> => {
    if (!token) {
      resetArticleActivity();
      return {
        ok: false,
        error: '\u8bf7\u5148\u767b\u5f55\u540e\u518d\u6e05\u7a7a\u6d4f\u89c8\u8bb0\u5f55\u3002',
      };
    }

    if (clearHistoryPending) {
      return { ok: true, value: undefined };
    }

    clearHistoryPending = true;
    invalidateActivityLoad();

    try {
      await clearArticleHistoryRequest(token);
      if (loadedToken !== token) {
        return { ok: true, value: undefined };
      }
      updateActivityState((prev) => ({
        ...applyClearHistoryMutation(prev),
        error: null,
      }));
      return { ok: true, value: undefined };
    } catch (error) {
      if (loadedToken !== token) {
        return { ok: true, value: undefined };
      }
      return { ok: false, error: setActivityError(error) };
    } finally {
      clearHistoryPending = false;
    }
  }, [token]);

  return {
    ...state,
    reload,
    toggleFavorite,
    addHistory,
    clearHistory,
  };
}

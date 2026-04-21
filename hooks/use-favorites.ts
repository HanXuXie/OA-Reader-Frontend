import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';

import { useAuthToken } from './use-auth-token';
import {
  applyFavoriteIdsSnapshot,
  applyOptimisticFavoriteToggle,
  beginFavoritesTokenSwitch,
  emptyFavoritesState,
  type FavoritesState,
} from './favorites-state';
import type { Article } from '../types/article';

export const FAVORITES_FETCH_LIMIT = 500;

const listeners = new Set<() => void>();

let favoritesState: FavoritesState = emptyFavoritesState;
let activeToken: string | null = null;
let loadedToken: string | null = null;
let loadPromise: Promise<FavoritesState> | null = null;

function publishFavoritesState(nextState: FavoritesState) {
  favoritesState = nextState;
  listeners.forEach((listener) => {
    try {
      listener();
    } catch (error) {
      console.error('Favorite listener error:', error);
    }
  });
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  return 'Failed to sync favorites. Please try again.';
}

async function loadFavorites(token: string, force = false) {
  if (!force && loadPromise) {
    return await loadPromise;
  }

  if (!force && favoritesState.isLoaded && loadedToken === token && !favoritesState.error) {
    return favoritesState;
  }

  loadedToken = token;
  publishFavoritesState({
    ...favoritesState,
    isLoading: true,
    error: null,
  });

  let promise: Promise<FavoritesState> | null = null;
  promise = (async () => {
    try {
      const { fetchFavoriteArticleIds } = await import('../services/article-activity');
      const response = await fetchFavoriteArticleIds(token, FAVORITES_FETCH_LIMIT);
      if (activeToken !== token) {
        return favoritesState;
      }

      const nextState = applyFavoriteIdsSnapshot({
        state: favoritesState,
        articleIds: response.article_ids,
      });
      publishFavoritesState(nextState);
      return nextState;
    } catch (error) {
      if (activeToken === token) {
        publishFavoritesState({
          ...favoritesState,
          isLoading: false,
          error: getErrorMessage(error),
        });
      }

      return favoritesState;
    } finally {
      if (promise && loadPromise === promise) {
        loadPromise = null;
      }
    }
  })();

  loadPromise = promise;
  return await promise;
}

export function subscribeFavorites(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getFavoritesSnapshot() {
  return favoritesState;
}

export function resetFavorites() {
  activeToken = null;
  loadedToken = null;
  loadPromise = null;
  publishFavoritesState(emptyFavoritesState);
}

export function useFavorites() {
  const token = useAuthToken();
  const state = useSyncExternalStore(
    subscribeFavorites,
    getFavoritesSnapshot,
    getFavoritesSnapshot
  );

  useEffect(() => {
    activeToken = token ?? null;

    if (!token) {
      if (favoritesState !== emptyFavoritesState) {
        resetFavorites();
      }
      return;
    }

    if (loadedToken !== token) {
      publishFavoritesState(beginFavoritesTokenSwitch(favoritesState));
      void loadFavorites(token, true);
      return;
    }

    if (!favoritesState.isLoaded && !loadPromise) {
      void loadFavorites(token, false);
    }
  }, [token]);

  const reload = useCallback(async () => {
    if (!token) {
      return favoritesState;
    }

    return await loadFavorites(token, true);
  }, [token]);

  const toggleFavorite = useCallback(
    async (article: Article) => {
      if (!token) {
        return {
          ok: false as const,
          error: 'Please log in again and retry.',
        };
      }

      const previousState = favoritesState;
      const nextIsFavorited = !previousState.favoriteIds[article.id];
      const nextState = applyOptimisticFavoriteToggle({
        state: previousState,
        articleId: article.id,
        nextIsFavorited,
      });
      publishFavoritesState(nextState);

      try {
        const { addFavoriteArticle, removeFavoriteArticle } = await import(
          '../services/article-activity'
        );
        if (nextIsFavorited) {
          await addFavoriteArticle(token, article.id);
        } else {
          await removeFavoriteArticle(token, article.id);
        }

        return {
          ok: true as const,
          value: nextIsFavorited,
        };
      } catch (error) {
        publishFavoritesState({
          ...previousState,
          error: getErrorMessage(error),
        });

        return {
          ok: false as const,
          error: getErrorMessage(error),
        };
      }
    },
    [token]
  );

  return useMemo(
    () => ({
      ...state,
      favoriteCount: state.articleIds.length,
      reload,
      toggleFavorite,
    }),
    [reload, state, toggleFavorite]
  );
}

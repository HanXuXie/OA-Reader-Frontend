import type { Article } from '@/types/article';

type ArticleIdMap = Record<number, boolean>;

export type ArticleActivityState = {
  favoriteArticles: Article[];
  historyArticles: Article[];
  favoriteIds: ArticleIdMap;
  historyIds: ArticleIdMap;
  favoriteCount: number;
  historyCount: number;
  isLoading: boolean;
  isLoaded: boolean;
  error: string | null;
};

export const ARTICLE_ACTIVITY_FETCH_LIMIT = 500;

export const emptyArticleActivityState: ArticleActivityState = {
  favoriteArticles: [],
  historyArticles: [],
  favoriteIds: {},
  historyIds: {},
  favoriteCount: 0,
  historyCount: 0,
  isLoading: false,
  isLoaded: false,
  error: null,
};

function buildArticleIdMap(articles: Article[]) {
  return articles.reduce<ArticleIdMap>((acc, article) => {
    acc[article.id] = true;
    return acc;
  }, {});
}

function upsertArticleAtFront(articles: Article[], article: Article, limit: number) {
  const nextArticles = [article, ...articles.filter((item) => item.id !== article.id)];
  return nextArticles.slice(0, limit);
}

export function shouldAutoLoadArticleActivity(options: {
  token?: string | null;
  loadedToken: string | null;
  state: ArticleActivityState;
  hasPendingMutation?: boolean;
}) {
  const { token, loadedToken, state, hasPendingMutation = false } = options;
  if (!token) {
    return false;
  }
  if (hasPendingMutation) {
    return false;
  }
  if (loadedToken !== token) {
    return true;
  }
  return !state.isLoaded && !state.isLoading && !state.error;
}

export function applyLoadedArticleActivity(options: {
  favorites: Article[];
  favoriteCount: number;
  history: Article[];
  historyCount: number;
}): ArticleActivityState {
  const { favorites, favoriteCount, history, historyCount } = options;
  return {
    favoriteArticles: favorites,
    historyArticles: history,
    favoriteIds: buildArticleIdMap(favorites),
    historyIds: buildArticleIdMap(history),
    favoriteCount,
    historyCount,
    isLoading: false,
    isLoaded: true,
    error: null,
  };
}

export function applyFavoriteMutation(options: {
  state: ArticleActivityState;
  article: Article;
  nextIsFavorited: boolean;
  limit?: number;
}): ArticleActivityState {
  const { state, article, nextIsFavorited, limit = ARTICLE_ACTIVITY_FETCH_LIMIT } = options;
  const favoriteIds = { ...state.favoriteIds };

  if (nextIsFavorited) {
    favoriteIds[article.id] = true;
  } else {
    delete favoriteIds[article.id];
  }

  const favoriteArticles = nextIsFavorited
    ? upsertArticleAtFront(state.favoriteArticles, article, limit)
    : state.favoriteArticles.filter((item) => item.id !== article.id);

  const favoriteCount = nextIsFavorited
    ? state.favoriteIds[article.id]
      ? state.favoriteCount
      : state.favoriteCount + 1
    : state.favoriteIds[article.id]
      ? Math.max(0, state.favoriteCount - 1)
      : state.favoriteCount;

  return {
    ...state,
    favoriteArticles,
    favoriteIds,
    favoriteCount,
  };
}

export function applyHistoryMutation(options: {
  state: ArticleActivityState;
  article: Article;
  limit?: number;
}): ArticleActivityState {
  const { state, article, limit = ARTICLE_ACTIVITY_FETCH_LIMIT } = options;
  const historyIds = {
    ...state.historyIds,
    [article.id]: true,
  };

  const historyArticles = upsertArticleAtFront(state.historyArticles, article, limit);
  const historyCount = state.historyIds[article.id]
    ? state.historyCount
    : state.historyCount + 1;

  return {
    ...state,
    historyArticles,
    historyIds,
    historyCount,
  };
}

export function applyClearHistoryMutation(
  state: ArticleActivityState
): ArticleActivityState {
  return {
    ...state,
    historyArticles: [],
    historyIds: {},
    historyCount: 0,
  };
}

type FavoriteIdMap = Record<number, boolean>;

export type FavoritesState = {
  articleIds: number[];
  favoriteIds: FavoriteIdMap;
  isLoading: boolean;
  isLoaded: boolean;
  error: string | null;
};

export const emptyFavoritesState: FavoritesState = {
  articleIds: [],
  favoriteIds: {},
  isLoading: false,
  isLoaded: false,
  error: null,
};

function buildFavoriteIdMap(articleIds: number[]) {
  return articleIds.reduce<FavoriteIdMap>((accumulator, articleId) => {
    accumulator[articleId] = true;
    return accumulator;
  }, {});
}

function normalizeArticleIds(articleIds: number[]) {
  const seen = new Set<number>();
  const nextArticleIds: number[] = [];

  articleIds.forEach((articleId) => {
    if (!Number.isInteger(articleId) || articleId <= 0 || seen.has(articleId)) {
      return;
    }

    seen.add(articleId);
    nextArticleIds.push(articleId);
  });

  return nextArticleIds;
}

export function applyFavoriteIdsSnapshot(options: {
  state: FavoritesState;
  articleIds: number[];
}): FavoritesState {
  const normalizedIds = normalizeArticleIds(options.articleIds);

  return {
    ...options.state,
    articleIds: normalizedIds,
    favoriteIds: buildFavoriteIdMap(normalizedIds),
    isLoading: false,
    isLoaded: true,
    error: null,
  };
}

export function applyOptimisticFavoriteToggle(options: {
  state: FavoritesState;
  articleId: number;
  nextIsFavorited: boolean;
}): FavoritesState {
  const { articleId, nextIsFavorited, state } = options;
  const normalizedIds = normalizeArticleIds(
    nextIsFavorited
      ? [articleId, ...state.articleIds]
      : state.articleIds.filter((item) => item !== articleId)
  );

  return {
    ...state,
    articleIds: normalizedIds,
    favoriteIds: buildFavoriteIdMap(normalizedIds),
    error: null,
  };
}

export function beginFavoritesTokenSwitch(state: FavoritesState): FavoritesState {
  return {
    ...state,
    articleIds: [],
    favoriteIds: {},
    isLoading: true,
    isLoaded: false,
    error: null,
  };
}

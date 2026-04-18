import type { Article } from '@/types/article';

type ArticleIdMap = Record<number, boolean>;

export type PendingFavoriteMutation = {
  article: Article;
  desired: boolean;
  updatedAt: number;
};

export type PendingFavoriteMutationMap = Record<number, PendingFavoriteMutation>;

export type LocalArticleActivitySnapshot = {
  favoriteArticles: Article[];
  historyArticles: Article[];
  pendingFavoriteMutations: PendingFavoriteMutationMap;
};

export type ArticleActivityState = {
  favoriteArticles: Article[];
  historyArticles: Article[];
  favoriteIds: ArticleIdMap;
  historyIds: ArticleIdMap;
  favoriteCount: number;
  historyCount: number;
  pendingFavoriteMutations: PendingFavoriteMutationMap;
  isLoading: boolean;
  isLoaded: boolean;
  favoritesSynced: boolean;
  error: string | null;
};

export const ARTICLE_ACTIVITY_FETCH_LIMIT = 500;
export const ARTICLE_HISTORY_LIMIT = 50;
const STORED_SUMMARY_MAX_LENGTH = 280;
const STORED_ATTACHMENTS_LIMIT = 6;

export const emptyArticleActivityState: ArticleActivityState = {
  favoriteArticles: [],
  historyArticles: [],
  favoriteIds: {},
  historyIds: {},
  favoriteCount: 0,
  historyCount: 0,
  pendingFavoriteMutations: {},
  isLoading: false,
  isLoaded: false,
  favoritesSynced: false,
  error: null,
};

function isValidArticle(article: Article | null | undefined): article is Article {
  return !!article && typeof article.id === 'number' && article.id > 0;
}

function buildArticleIdMap(articles: Article[]) {
  return articles.reduce<ArticleIdMap>((acc, article) => {
    acc[article.id] = true;
    return acc;
  }, {});
}

function dedupeArticles(articles: Article[], limit: number) {
  const seen = new Set<number>();
  const nextArticles: Article[] = [];

  articles.forEach((article) => {
    if (!isValidArticle(article) || seen.has(article.id)) {
      return;
    }
    seen.add(article.id);
    nextArticles.push(article);
  });

  return nextArticles.slice(0, limit);
}

function upsertArticleAtFront(articles: Article[], article: Article, limit: number) {
  return dedupeArticles([article, ...articles], limit);
}

function sanitizePendingFavoriteMutations(
  pendingFavoriteMutations: PendingFavoriteMutationMap | null | undefined
) {
  if (!pendingFavoriteMutations || typeof pendingFavoriteMutations !== 'object') {
    return {} as PendingFavoriteMutationMap;
  }

  const nextMutations: PendingFavoriteMutationMap = {};

  Object.entries(pendingFavoriteMutations).forEach(([articleIdKey, mutation]) => {
    if (!mutation || typeof mutation !== 'object') {
      return;
    }

    const articleId = Number.parseInt(articleIdKey, 10);
    const article = mutation.article;
    const desired = mutation.desired;
    const updatedAt =
      typeof mutation.updatedAt === 'number' && Number.isFinite(mutation.updatedAt)
        ? mutation.updatedAt
        : 0;

    if (!Number.isInteger(articleId) || !isValidArticle(article) || typeof desired !== 'boolean') {
      return;
    }

    nextMutations[articleId] = {
      article: sanitizeArticleForStorage(article),
      desired,
      updatedAt,
    };
  });

  return nextMutations;
}

function truncateText(value: unknown, maxLength: number) {
  if (typeof value !== 'string') {
    return undefined;
  }

  const normalized = value.trim();
  if (!normalized) {
    return undefined;
  }
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return normalized.slice(0, maxLength);
}

function sanitizeArticleForStorage(article: Article): Article {
  const attachments = Array.isArray(article.attachments)
    ? article.attachments
        .map((attachment) => {
          if (!attachment || typeof attachment !== 'object') {
            return null;
          }

          const name =
            typeof attachment.name === 'string' && attachment.name.trim()
              ? attachment.name.trim()
              : typeof attachment.title === 'string' && attachment.title.trim()
                ? attachment.title.trim()
                : typeof attachment.filename === 'string' && attachment.filename.trim()
                  ? attachment.filename.trim()
                  : typeof attachment.file_name === 'string' && attachment.file_name.trim()
                    ? attachment.file_name.trim()
                    : '';
          const url =
            typeof attachment.url === 'string' && attachment.url.trim()
              ? attachment.url.trim()
              : typeof attachment.link === 'string' && attachment.link.trim()
                ? attachment.link.trim()
                : '';

          if (!name && !url) {
            return null;
          }

          return {
            ...(name ? { name } : {}),
            ...(url ? { url } : {}),
          };
        })
        .filter(
          (attachment): attachment is { name?: string; url?: string } => attachment !== null
        )
        .slice(0, STORED_ATTACHMENTS_LIMIT)
    : undefined;

  return {
    id: article.id,
    title: truncateText(article.title, 180) ?? `Article ${article.id}`,
    unit: truncateText(article.unit, 80),
    link: truncateText(article.link, 400),
    published_on: truncateText(article.published_on, 40),
    created_at: truncateText(article.created_at, 40),
    summary: truncateText(article.summary, STORED_SUMMARY_MAX_LENGTH),
    attachments: attachments && attachments.length > 0 ? attachments : undefined,
  };
}

function applyPendingFavoriteOverlay(
  favoriteArticles: Article[],
  pendingFavoriteMutations: PendingFavoriteMutationMap
) {
  let nextFavorites = dedupeArticles(favoriteArticles, ARTICLE_ACTIVITY_FETCH_LIMIT);

  Object.values(pendingFavoriteMutations)
    .slice()
    .sort((a, b) => a.updatedAt - b.updatedAt)
    .forEach((mutation) => {
      if (mutation.desired) {
        nextFavorites = upsertArticleAtFront(
          nextFavorites,
          mutation.article,
          ARTICLE_ACTIVITY_FETCH_LIMIT
        );
        return;
      }

      nextFavorites = nextFavorites.filter((article) => article.id !== mutation.article.id);
    });

  return nextFavorites;
}

function buildDerivedActivityState(
  favoriteArticles: Article[],
  historyArticles: Article[]
) {
  const nextFavoriteArticles = dedupeArticles(favoriteArticles, ARTICLE_ACTIVITY_FETCH_LIMIT);
  const nextHistoryArticles = dedupeArticles(historyArticles, ARTICLE_HISTORY_LIMIT);

  return {
    favoriteArticles: nextFavoriteArticles,
    historyArticles: nextHistoryArticles,
    favoriteIds: buildArticleIdMap(nextFavoriteArticles),
    historyIds: buildArticleIdMap(nextHistoryArticles),
    favoriteCount: nextFavoriteArticles.length,
    historyCount: nextHistoryArticles.length,
  };
}

export function hasPendingFavoriteMutations(state: ArticleActivityState) {
  return Object.keys(state.pendingFavoriteMutations).length > 0;
}

export function shouldAutoSyncFavoriteActivity(options: {
  token?: string | null;
  loadedToken: string | null;
  state: ArticleActivityState;
  isSyncingFavorites?: boolean;
}) {
  const { token, loadedToken, state, isSyncingFavorites = false } = options;

  if (!token || !state.isLoaded || isSyncingFavorites) {
    return false;
  }
  if (loadedToken !== token) {
    return true;
  }
  if (state.error) {
    return false;
  }
  if (hasPendingFavoriteMutations(state)) {
    return false;
  }
  return !state.favoritesSynced;
}

export function applyHydratedLocalArticleActivity(
  snapshot?: Partial<LocalArticleActivitySnapshot> | null
): ArticleActivityState {
  const pendingFavoriteMutations = sanitizePendingFavoriteMutations(
    snapshot?.pendingFavoriteMutations
  );
  const favoriteArticles = applyPendingFavoriteOverlay(
    Array.isArray(snapshot?.favoriteArticles)
      ? snapshot.favoriteArticles.map(sanitizeArticleForStorage)
      : [],
    pendingFavoriteMutations
  );
  const historyArticles = Array.isArray(snapshot?.historyArticles)
    ? snapshot.historyArticles.map(sanitizeArticleForStorage)
    : [];

  return {
    ...buildDerivedActivityState(favoriteArticles, historyArticles),
    pendingFavoriteMutations,
    isLoading: false,
    isLoaded: true,
    favoritesSynced: false,
    error: null,
  };
}

export function applyFavoriteServerSnapshot(options: {
  state: ArticleActivityState;
  favoriteArticles: Article[];
}): ArticleActivityState {
  const { state, favoriteArticles } = options;
  const nextFavoriteArticles = applyPendingFavoriteOverlay(
    favoriteArticles,
    state.pendingFavoriteMutations
  );

  return {
    ...state,
    ...buildDerivedActivityState(nextFavoriteArticles, state.historyArticles),
    isLoading: false,
    isLoaded: true,
    favoritesSynced: !hasPendingFavoriteMutations(state),
    error: null,
  };
}

export function applyFavoriteMutation(options: {
  state: ArticleActivityState;
  article: Article;
  nextIsFavorited: boolean;
  updatedAt?: number;
}): ArticleActivityState {
  const { state, article, nextIsFavorited, updatedAt = Date.now() } = options;
  const pendingFavoriteMutations = {
    ...state.pendingFavoriteMutations,
    [article.id]: {
      article,
      desired: nextIsFavorited,
      updatedAt,
    },
  };

  const favoriteArticles = nextIsFavorited
    ? upsertArticleAtFront(state.favoriteArticles, article, ARTICLE_ACTIVITY_FETCH_LIMIT)
    : state.favoriteArticles.filter((item) => item.id !== article.id);

  return {
    ...state,
    ...buildDerivedActivityState(favoriteArticles, state.historyArticles),
    pendingFavoriteMutations,
    favoritesSynced: false,
    error: null,
  };
}

export function applyFavoriteSyncSuccess(options: {
  state: ArticleActivityState;
  articleId: number;
  updatedAt: number;
}): ArticleActivityState {
  const { state, articleId, updatedAt } = options;
  const currentMutation = state.pendingFavoriteMutations[articleId];

  if (!currentMutation || currentMutation.updatedAt !== updatedAt) {
    return state;
  }

  const nextPendingFavoriteMutations = { ...state.pendingFavoriteMutations };
  delete nextPendingFavoriteMutations[articleId];

  return {
    ...state,
    pendingFavoriteMutations: nextPendingFavoriteMutations,
    favoritesSynced: Object.keys(nextPendingFavoriteMutations).length === 0,
    error: null,
  };
}

export function applyHistoryMutation(options: {
  state: ArticleActivityState;
  article: Article;
}): ArticleActivityState {
  const { state, article } = options;
  const historyArticles = upsertArticleAtFront(
    state.historyArticles,
    article,
    ARTICLE_HISTORY_LIMIT
  );

  return {
    ...state,
    ...buildDerivedActivityState(state.favoriteArticles, historyArticles),
  };
}

export function applyClearHistoryMutation(
  state: ArticleActivityState
): ArticleActivityState {
  return {
    ...state,
    ...buildDerivedActivityState(state.favoriteArticles, []),
  };
}

export function buildLocalArticleActivitySnapshot(
  state: ArticleActivityState
): LocalArticleActivitySnapshot {
  return {
    favoriteArticles: dedupeArticles(state.favoriteArticles, ARTICLE_ACTIVITY_FETCH_LIMIT).map(
      sanitizeArticleForStorage
    ),
    historyArticles: dedupeArticles(state.historyArticles, ARTICLE_HISTORY_LIMIT).map(
      sanitizeArticleForStorage
    ),
    pendingFavoriteMutations: sanitizePendingFavoriteMutations(
      state.pendingFavoriteMutations
    ),
  };
}

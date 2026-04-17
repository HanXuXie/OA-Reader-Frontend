import { useCallback, useEffect, useState } from 'react';

import type { Article } from '@/types/article';
import {
  addArticleToHistory,
  clearArticleHistory,
  getFavoriteArticleIds,
  getFavoriteArticles,
  getHistoryArticleIds,
  getHistoryArticles,
  subscribeArticleActivity,
  toggleFavoriteArticle,
} from '@/storage/article-activity';

type ArticleIdMap = Record<number, boolean>;

export function useArticleActivity() {
  const [favoriteArticles, setFavoriteArticles] = useState<Article[]>([]);
  const [historyArticles, setHistoryArticles] = useState<Article[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<ArticleIdMap>({});
  const [historyIds, setHistoryIds] = useState<ArticleIdMap>({});
  const [isLoaded, setIsLoaded] = useState(false);

  const reload = useCallback(async () => {
    const [nextFavoriteArticles, nextHistoryArticles, nextFavoriteIds, nextHistoryIds] =
      await Promise.all([
        getFavoriteArticles(),
        getHistoryArticles(),
        getFavoriteArticleIds(),
        getHistoryArticleIds(),
      ]);

    setFavoriteArticles(nextFavoriteArticles);
    setHistoryArticles(nextHistoryArticles);
    setFavoriteIds(nextFavoriteIds);
    setHistoryIds(nextHistoryIds);
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    void reload();
    return subscribeArticleActivity(() => {
      void reload();
    });
  }, [reload]);

  const toggleFavorite = useCallback(async (article: Article) => {
    return await toggleFavoriteArticle(article);
  }, []);

  const addHistory = useCallback(async (article: Article) => {
    await addArticleToHistory(article);
  }, []);

  const clearHistory = useCallback(async () => {
    await clearArticleHistory();
  }, []);

  return {
    favoriteArticles,
    historyArticles,
    favoriteIds,
    historyIds,
    favoriteCount: favoriteArticles.length,
    historyCount: historyArticles.length,
    isLoaded,
    reload,
    toggleFavorite,
    addHistory,
    clearHistory,
  };
}

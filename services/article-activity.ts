import { buildAuthHeaders, getApiBaseUrl } from '@/services/api';
import type { Article } from '@/types/article';

const ARTICLE_ACTIVITY_API = {
  favorites: '/user/articles/favorites',
  history: '/user/articles/history',
} as const;

export type ArticleActivityResponse = {
  articles: Article[];
  total: number;
};

function buildAuthorizedHeaders(token: string) {
  return buildAuthHeaders(token);
}

async function parseErrorMessage(response: Response) {
  try {
    const data = await response.json();
    if (typeof data?.error === 'string' && data.error) {
      return data.error;
    }
  } catch {
    // ignore and fall through to generic status error
  }

  return `Article activity API request failed with status ${response.status}`;
}

async function fetchActivityList(path: string, token: string, limit: number) {
  const response = await fetch(`${getApiBaseUrl()}${path}?limit=${limit}`, {
    headers: buildAuthorizedHeaders(token),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return (await response.json()) as ArticleActivityResponse;
}

async function sendActivityMutation(path: string, token: string, method: 'POST' | 'DELETE') {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    headers: buildAuthorizedHeaders(token),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }
}

export async function fetchFavoriteArticles(token: string, limit: number) {
  return await fetchActivityList(ARTICLE_ACTIVITY_API.favorites, token, limit);
}

export async function addFavoriteArticle(token: string, articleId: number) {
  await sendActivityMutation(`${ARTICLE_ACTIVITY_API.favorites}/${articleId}`, token, 'POST');
}

export async function removeFavoriteArticle(token: string, articleId: number) {
  await sendActivityMutation(`${ARTICLE_ACTIVITY_API.favorites}/${articleId}`, token, 'DELETE');
}

export async function fetchHistoryArticles(token: string, limit: number) {
  return await fetchActivityList(ARTICLE_ACTIVITY_API.history, token, limit);
}

export async function recordArticleHistory(token: string, articleId: number) {
  await sendActivityMutation(`${ARTICLE_ACTIVITY_API.history}/${articleId}`, token, 'POST');
}

export async function clearArticleHistory(token: string) {
  await sendActivityMutation(ARTICLE_ACTIVITY_API.history, token, 'DELETE');
}

import { buildAuthHeaders, getApiBaseUrl } from '@/services/api';

const ARTICLE_ACTIVITY_API = {
  favorites: '/user/articles/favorites',
} as const;

export type FavoriteArticleIdsResponse = {
  article_ids: number[];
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

  return (await response.json()) as FavoriteArticleIdsResponse;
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

export async function fetchFavoriteArticleIds(token: string, limit: number) {
  return await fetchActivityList(ARTICLE_ACTIVITY_API.favorites, token, limit);
}

export async function addFavoriteArticle(token: string, articleId: number) {
  await sendActivityMutation(`${ARTICLE_ACTIVITY_API.favorites}/${articleId}`, token, 'POST');
}

export async function removeFavoriteArticle(token: string, articleId: number) {
  await sendActivityMutation(`${ARTICLE_ACTIVITY_API.favorites}/${articleId}`, token, 'DELETE');
}

import type { UserProfile } from '../types/profile';

const ARTICLE_ACTIVITY_STORAGE_KEY_PREFIX = 'article_activity.local.v1';

export function resolveArticleActivityStorageScope(profile?: UserProfile | null) {
  const candidates = [profile?.id, profile?.username];

  for (const value of candidates) {
    if (typeof value !== 'string') {
      continue;
    }
    const normalized = value.trim();
    if (normalized) {
      return normalized;
    }
  }

  return null;
}

export function buildArticleActivityStorageKey(scope?: string | null) {
  if (!scope) {
    return ARTICLE_ACTIVITY_STORAGE_KEY_PREFIX;
  }
  return `${ARTICLE_ACTIVITY_STORAGE_KEY_PREFIX}:${encodeURIComponent(scope)}`;
}

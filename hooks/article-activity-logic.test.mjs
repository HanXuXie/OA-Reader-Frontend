import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ARTICLE_HISTORY_LIMIT,
  applyClearHistoryMutation,
  applyFavoriteMutation,
  applyFavoriteServerSnapshot,
  applyFavoriteSyncSuccess,
  applyHistoryMutation,
  applyHydratedLocalArticleActivity,
  emptyArticleActivityState,
  shouldAutoSyncFavoriteActivity,
} from './article-activity-logic.ts';

function createArticle(id, title = `Article ${id}`) {
  return {
    id,
    title,
    unit: 'Office',
    published_on: '2026-04-18',
    summary: `Summary ${id}`,
  };
}

test('shouldAutoSyncFavoriteActivity waits until local snapshot is hydrated', () => {
  const shouldSync = shouldAutoSyncFavoriteActivity({
    token: 'token-1',
    loadedToken: 'token-1',
    state: emptyArticleActivityState,
  });

  assert.equal(shouldSync, false);
});

test('shouldAutoSyncFavoriteActivity syncs immediately when token changes', () => {
  const shouldSync = shouldAutoSyncFavoriteActivity({
    token: 'token-2',
    loadedToken: 'token-1',
    state: {
      ...emptyArticleActivityState,
      isLoaded: true,
    },
  });

  assert.equal(shouldSync, true);
});

test('shouldAutoSyncFavoriteActivity stops retrying after an error for the same token', () => {
  const shouldSync = shouldAutoSyncFavoriteActivity({
    token: 'token-1',
    loadedToken: 'token-1',
    state: {
      ...emptyArticleActivityState,
      isLoaded: true,
      error: 'sync failed',
      favoritesSynced: false,
    },
  });

  assert.equal(shouldSync, false);
});

test('shouldAutoSyncFavoriteActivity skips sync while a pending mutation exists', () => {
  const article = createArticle(7);
  const shouldSync = shouldAutoSyncFavoriteActivity({
    token: 'token-1',
    loadedToken: 'token-1',
    state: {
      ...emptyArticleActivityState,
      isLoaded: true,
      pendingFavoriteMutations: {
        7: {
          article,
          desired: true,
          updatedAt: 100,
        },
      },
      favoritesSynced: false,
    },
  });

  assert.equal(shouldSync, false);
});

test('shouldAutoSyncFavoriteActivity syncs remote favorites after local hydrate when there are no pending changes', () => {
  const shouldSync = shouldAutoSyncFavoriteActivity({
    token: 'token-1',
    loadedToken: 'token-1',
    state: {
      ...emptyArticleActivityState,
      isLoaded: true,
      favoritesSynced: false,
    },
  });

  assert.equal(shouldSync, true);
});

test('applyHydratedLocalArticleActivity overlays pending favorite mutations and caps history size', () => {
  const article1 = createArticle(1);
  const article2 = createArticle(2);
  const historyArticles = Array.from({ length: ARTICLE_HISTORY_LIMIT + 5 }, (_, index) =>
    createArticle(index + 1)
  );

  const hydrated = applyHydratedLocalArticleActivity({
    favoriteArticles: [article1],
    historyArticles,
    pendingFavoriteMutations: {
      1: {
        article: article1,
        desired: false,
        updatedAt: 10,
      },
      2: {
        article: article2,
        desired: true,
        updatedAt: 20,
      },
    },
  });

  assert.deepEqual(hydrated.favoriteArticles.map((item) => item.id), [2]);
  assert.equal(hydrated.favoriteIds[1], undefined);
  assert.equal(hydrated.favoriteIds[2], true);
  assert.equal(hydrated.historyCount, ARTICLE_HISTORY_LIMIT);
  assert.deepEqual(
    hydrated.historyArticles.map((item) => item.id),
    Array.from({ length: ARTICLE_HISTORY_LIMIT }, (_, index) => index + 1)
  );
  assert.equal(hydrated.isLoaded, true);
  assert.equal(hydrated.favoritesSynced, false);
});

test('applyFavoriteServerSnapshot keeps local pending favorite overlay on top of server data', () => {
  const article1 = createArticle(1);
  const article2 = createArticle(2);
  const article3 = createArticle(3);
  const hydrated = applyHydratedLocalArticleActivity({
    favoriteArticles: [article1],
    pendingFavoriteMutations: {
      2: {
        article: article2,
        desired: true,
        updatedAt: 20,
      },
      3: {
        article: article3,
        desired: false,
        updatedAt: 30,
      },
    },
  });

  const merged = applyFavoriteServerSnapshot({
    state: hydrated,
    favoriteArticles: [article1, article3],
  });

  assert.deepEqual(merged.favoriteArticles.map((item) => item.id), [2, 1]);
  assert.equal(merged.favoriteIds[2], true);
  assert.equal(merged.favoriteIds[3], undefined);
  assert.equal(merged.favoritesSynced, false);
});

test('applyFavoriteMutation updates list, ids and pending sync state incrementally', () => {
  const article = createArticle(9);
  const added = applyFavoriteMutation({
    state: {
      ...emptyArticleActivityState,
      isLoaded: true,
      favoritesSynced: true,
    },
    article,
    nextIsFavorited: true,
    updatedAt: 100,
  });

  assert.equal(added.favoriteIds[9], true);
  assert.equal(added.favoriteCount, 1);
  assert.deepEqual(added.favoriteArticles.map((item) => item.id), [9]);
  assert.equal(added.pendingFavoriteMutations[9].desired, true);
  assert.equal(added.pendingFavoriteMutations[9].updatedAt, 100);
  assert.equal(added.favoritesSynced, false);

  const removed = applyFavoriteMutation({
    state: added,
    article,
    nextIsFavorited: false,
    updatedAt: 200,
  });

  assert.equal(removed.favoriteIds[9], undefined);
  assert.equal(removed.favoriteCount, 0);
  assert.deepEqual(removed.favoriteArticles, []);
  assert.equal(removed.pendingFavoriteMutations[9].desired, false);
  assert.equal(removed.pendingFavoriteMutations[9].updatedAt, 200);
});

test('applyFavoriteSyncSuccess only clears the matching mutation version', () => {
  const article = createArticle(5);
  const updated = applyFavoriteMutation({
    state: {
      ...emptyArticleActivityState,
      isLoaded: true,
    },
    article,
    nextIsFavorited: true,
    updatedAt: 100,
  });
  const retoggled = applyFavoriteMutation({
    state: updated,
    article,
    nextIsFavorited: false,
    updatedAt: 200,
  });

  const staleSuccess = applyFavoriteSyncSuccess({
    state: retoggled,
    articleId: 5,
    updatedAt: 100,
  });

  assert.equal(staleSuccess.pendingFavoriteMutations[5].updatedAt, 200);

  const latestSuccess = applyFavoriteSyncSuccess({
    state: staleSuccess,
    articleId: 5,
    updatedAt: 200,
  });

  assert.equal(latestSuccess.pendingFavoriteMutations[5], undefined);
  assert.equal(latestSuccess.favoritesSynced, true);
});

test('applyHistoryMutation moves duplicate article to the top and keeps only the newest 50 items', () => {
  const historySeed = Array.from({ length: ARTICLE_HISTORY_LIMIT }, (_, index) =>
    createArticle(index + 1)
  );
  let state = applyHydratedLocalArticleActivity({
    historyArticles: historySeed,
  });

  state = applyHistoryMutation({
    state,
    article: createArticle(20),
  });

  assert.equal(state.historyCount, ARTICLE_HISTORY_LIMIT);
  assert.deepEqual(state.historyArticles.slice(0, 3).map((item) => item.id), [20, 1, 2]);
  assert.equal(state.historyIds[20], true);

  state = applyHistoryMutation({
    state,
    article: createArticle(999),
  });

  assert.equal(state.historyCount, ARTICLE_HISTORY_LIMIT);
  assert.deepEqual(state.historyArticles.slice(0, 3).map((item) => item.id), [999, 20, 1]);
  assert.equal(state.historyIds[50], undefined);
});

test('applyClearHistoryMutation clears local history while preserving favorites and sync state', () => {
  const article = createArticle(11);
  const withHistory = applyHistoryMutation({
    state: {
      ...emptyArticleActivityState,
      favoriteArticles: [article],
      favoriteIds: { 11: true },
      favoriteCount: 1,
      pendingFavoriteMutations: {
        11: {
          article,
          desired: true,
          updatedAt: 100,
        },
      },
      favoritesSynced: false,
      isLoaded: true,
    },
    article: createArticle(12),
  });

  const cleared = applyClearHistoryMutation(withHistory);

  assert.equal(cleared.historyCount, 0);
  assert.deepEqual(cleared.historyArticles, []);
  assert.deepEqual(cleared.historyIds, {});
  assert.equal(cleared.favoriteCount, 1);
  assert.equal(cleared.favoriteIds[11], true);
  assert.equal(cleared.pendingFavoriteMutations[11].updatedAt, 100);
  assert.equal(cleared.favoritesSynced, false);
  assert.equal(cleared.isLoaded, true);
});

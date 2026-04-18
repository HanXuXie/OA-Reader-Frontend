import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyClearHistoryMutation,
  applyFavoriteMutation,
  applyHistoryMutation,
  emptyArticleActivityState,
  shouldAutoLoadArticleActivity,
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

test('shouldAutoLoadArticleActivity stops retrying after an error until explicit reload', () => {
  const shouldLoad = shouldAutoLoadArticleActivity({
    token: 'token-1',
    loadedToken: 'token-1',
    state: {
      ...emptyArticleActivityState,
      isLoading: false,
      isLoaded: false,
      error: 'service unavailable',
    },
  });

  assert.equal(shouldLoad, false);
});

test('shouldAutoLoadArticleActivity loads immediately when token changes', () => {
  const shouldLoad = shouldAutoLoadArticleActivity({
    token: 'token-2',
    loadedToken: 'token-1',
    state: {
      ...emptyArticleActivityState,
      isLoaded: true,
    },
  });

  assert.equal(shouldLoad, true);
});

test('shouldAutoLoadArticleActivity does not auto load while a mutation is pending', () => {
  const shouldLoad = shouldAutoLoadArticleActivity({
    token: 'token-1',
    loadedToken: 'token-1',
    hasPendingMutation: true,
    state: {
      ...emptyArticleActivityState,
      isLoading: false,
      isLoaded: false,
      error: null,
    },
  });

  assert.equal(shouldLoad, false);
});

test('applyFavoriteMutation updates ids, count and list incrementally', () => {
  const article = createArticle(7);
  const added = applyFavoriteMutation({
    state: emptyArticleActivityState,
    article,
    nextIsFavorited: true,
  });

  assert.equal(added.favoriteIds[7], true);
  assert.equal(added.favoriteCount, 1);
  assert.deepEqual(added.favoriteArticles.map((item) => item.id), [7]);

  const removed = applyFavoriteMutation({
    state: added,
    article,
    nextIsFavorited: false,
  });

  assert.equal(removed.favoriteIds[7], undefined);
  assert.equal(removed.favoriteCount, 0);
  assert.deepEqual(removed.favoriteArticles, []);
});

test('applyHistoryMutation moves an existing article to the top without double counting', () => {
  const article1 = createArticle(1);
  const article2 = createArticle(2);
  const first = applyHistoryMutation({
    state: emptyArticleActivityState,
    article: article1,
  });
  const second = applyHistoryMutation({
    state: first,
    article: article2,
  });
  const third = applyHistoryMutation({
    state: second,
    article: article1,
  });

  assert.equal(third.historyCount, 2);
  assert.deepEqual(third.historyArticles.map((item) => item.id), [1, 2]);
});

test('applyClearHistoryMutation clears ids and count while preserving unrelated state', () => {
  const article = createArticle(9);
  const withHistory = applyHistoryMutation({
    state: {
      ...emptyArticleActivityState,
      favoriteCount: 3,
      isLoaded: true,
    },
    article,
  });

  const cleared = applyClearHistoryMutation(withHistory);

  assert.equal(cleared.historyCount, 0);
  assert.deepEqual(cleared.historyArticles, []);
  assert.deepEqual(cleared.historyIds, {});
  assert.equal(cleared.favoriteCount, 3);
  assert.equal(cleared.isLoaded, true);
});

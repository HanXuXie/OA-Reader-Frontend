import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyFavoriteIdsSnapshot,
  applyOptimisticFavoriteToggle,
  beginFavoritesTokenSwitch,
  emptyFavoritesState,
} from './favorites-state.ts';

function createArticle(id, title = `Article ${id}`) {
  return { id, title };
}

test('applyFavoriteIdsSnapshot keeps article ids aligned with server order', () => {
  const nextState = applyFavoriteIdsSnapshot({
    state: emptyFavoritesState,
    articleIds: [7, 2],
  });

  assert.deepEqual(nextState.articleIds, [7, 2]);
  assert.equal(nextState.favoriteIds[7], true);
  assert.equal(nextState.favoriteIds[2], true);
  assert.equal(nextState.isLoaded, true);
  assert.equal(nextState.error, null);
});

test('applyOptimisticFavoriteToggle adds a favorite to the front before the request resolves', () => {
  const article = createArticle(11);

  const nextState = applyOptimisticFavoriteToggle({
    state: emptyFavoritesState,
    articleId: article.id,
    nextIsFavorited: true,
  });

  assert.deepEqual(nextState.articleIds, [11]);
  assert.equal(nextState.favoriteIds[11], true);
});

test('applyOptimisticFavoriteToggle removes a favorite and preserves remaining order', () => {
  const state = applyFavoriteIdsSnapshot({
    state: emptyFavoritesState,
    articleIds: [8, 3],
  });

  const nextState = applyOptimisticFavoriteToggle({
    state,
    articleId: 8,
    nextIsFavorited: false,
  });

  assert.deepEqual(nextState.articleIds, [3]);
  assert.equal(nextState.favoriteIds[8], undefined);
  assert.equal(nextState.favoriteIds[3], true);
});

test('beginFavoritesTokenSwitch clears visible favorites before loading another account', () => {
  const state = applyFavoriteIdsSnapshot({
    state: {
      ...emptyFavoritesState,
      error: 'old error',
    },
    articleIds: [8, 3],
  });

  const nextState = beginFavoritesTokenSwitch(state);

  assert.deepEqual(nextState.articleIds, []);
  assert.deepEqual(nextState.favoriteIds, {});
  assert.equal(nextState.isLoading, true);
  assert.equal(nextState.isLoaded, false);
  assert.equal(nextState.error, null);
});

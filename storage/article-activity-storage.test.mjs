import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildArticleActivityStorageKey,
  resolveArticleActivityStorageScope,
} from './article-activity-scope.ts';

test('resolveArticleActivityStorageScope prefers user id over username', () => {
  assert.equal(
    resolveArticleActivityStorageScope({
      id: 'user-1',
      username: 'alice',
    }),
    'user-1'
  );
});

test('resolveArticleActivityStorageScope falls back to username', () => {
  assert.equal(
    resolveArticleActivityStorageScope({
      username: 'alice',
    }),
    'alice'
  );
});

test('buildArticleActivityStorageKey scopes per user', () => {
  assert.equal(
    buildArticleActivityStorageKey('user-1'),
    'article_activity.local.v1:user-1'
  );
});

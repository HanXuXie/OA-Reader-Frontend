import test from 'node:test';
import assert from 'node:assert/strict';

import {
  removeArticleEntry,
  toggleArticleEntry,
  upsertArticleEntry,
} from './article-activity.ts';

const articleA = {
  id: 101,
  title: '通知 A',
  unit: '党委组织部',
  summary: '摘要 A',
};

const articleB = {
  id: 102,
  title: '通知 B',
  unit: '教务处',
  summary: '摘要 B',
};

const articleC = {
  id: 103,
  title: '通知 C',
  unit: '研究生院',
  summary: '摘要 C',
};

test('upsertArticleEntry places the latest article at the front', () => {
  const result = upsertArticleEntry([articleA], articleB, 2_000, 10);

  assert.deepEqual(
    result.map((item) => ({ id: item.id, saved_at: item.saved_at })),
    [
      { id: 102, saved_at: 2_000 },
      { id: 101, saved_at: undefined },
    ]
  );
});

test('upsertArticleEntry deduplicates existing article and refreshes snapshot', () => {
  const result = upsertArticleEntry(
    [{ ...articleA, title: '旧标题', saved_at: 1_000 }, articleB],
    { ...articleA, title: '新标题' },
    3_000,
    10
  );

  assert.equal(result.length, 2);
  assert.equal(result[0].id, 101);
  assert.equal(result[0].title, '新标题');
  assert.equal(result[0].saved_at, 3_000);
});

test('upsertArticleEntry respects the max length limit', () => {
  const result = upsertArticleEntry([articleA, articleB], articleC, 4_000, 2);

  assert.deepEqual(result.map((item) => item.id), [103, 101]);
});

test('toggleArticleEntry adds missing article', () => {
  const result = toggleArticleEntry([articleA], articleB, 5_000);

  assert.equal(result.active, true);
  assert.deepEqual(result.items.map((item) => item.id), [102, 101]);
});

test('toggleArticleEntry removes existing article', () => {
  const result = toggleArticleEntry([{ ...articleA, saved_at: 1_000 }, articleB], articleA, 6_000);

  assert.equal(result.active, false);
  assert.deepEqual(result.items.map((item) => item.id), [102]);
});

test('removeArticleEntry removes target article by id', () => {
  const result = removeArticleEntry([articleA, articleB, articleC], articleB.id);

  assert.deepEqual(result.map((item) => item.id), [101, 103]);
});

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildArticlesFromDateCache,
  countArticlesFromDateCache,
  getArticleDateKey,
  getLocalDateKey,
  mergeArticlesIntoDateCache,
} from './article-filter-cache.ts';

function createArticle(id, dateKey, unit = '研究生院') {
  return {
    id,
    title: `Article ${id}`,
    unit,
    published_on: dateKey,
    created_at: `${dateKey}T10:00:00Z`,
    summary: `Summary ${id}`,
  };
}

test('mergeArticlesIntoDateCache buckets articles by their real date instead of the caller date', () => {
  const cache = new Map();
  const article16 = createArticle(16, '2026-04-16');
  const article18 = createArticle(18, '2026-04-18');

  mergeArticlesIntoDateCache(cache, [article16, article18]);

  assert.deepEqual((cache.get('2026-04-16') ?? []).map((item) => item.id), [16]);
  assert.deepEqual((cache.get('2026-04-18') ?? []).map((item) => item.id), [18]);
});

test('buildArticlesFromDateCache ignores polluted bucket entries whose date does not match the bucket key', () => {
  const cache = new Map([
    [
      '2026-04-18',
      [
        createArticle(18, '2026-04-18'),
        createArticle(17, '2026-04-17'),
      ],
    ],
  ]);

  const list = buildArticlesFromDateCache(['2026-04-18'], null, cache);

  assert.deepEqual(list.map((item) => item.id), [18]);
});

test('countArticlesFromDateCache counts only the real range and respects unit filtering', () => {
  const cache = new Map([
    ['2026-04-16', [createArticle(1, '2026-04-16', '研究生院')]],
    [
      '2026-04-18',
      [
        createArticle(2, '2026-04-18', '研究生院'),
        createArticle(3, '2026-04-18', '教务处'),
      ],
    ],
  ]);

  assert.equal(
    countArticlesFromDateCache(['2026-04-16', '2026-04-18'], null, cache),
    3
  );
  assert.equal(
    countArticlesFromDateCache(['2026-04-16', '2026-04-18'], '研究生院', cache),
    2
  );
});

test('getArticleDateKey supports published_on and created_at fallback', () => {
  assert.equal(getArticleDateKey(createArticle(8, '2026-04-18')), '2026-04-18');
  assert.equal(
    getArticleDateKey({
      id: 9,
      title: 'fallback',
      created_at: '2026-04-17T08:00:00Z',
    }),
    '2026-04-17'
  );
});

test('getLocalDateKey keeps the device local day instead of converting to UTC', () => {
  assert.equal(getLocalDateKey(new Date(2026, 3, 21, 0, 30)), '2026-04-21');
});

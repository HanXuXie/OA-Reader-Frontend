import test from 'node:test';
import assert from 'node:assert/strict';

import { selectArticleCacheKeysToPrune } from './article-cache-prune.ts';

test('selectArticleCacheKeysToPrune removes the oldest overflow entries', () => {
  const dayEntries = [
    { key: 'day-1', cachedAt: 100 },
    { key: 'day-2', cachedAt: 200 },
    { key: 'day-3', cachedAt: 300 },
  ];
  const detailEntries = [
    { key: 'detail-1', cachedAt: 100 },
    { key: 'detail-2', cachedAt: 200 },
    { key: 'detail-3', cachedAt: 300 },
    { key: 'detail-4', cachedAt: 400 },
  ];

  const keys = selectArticleCacheKeysToPrune(dayEntries, detailEntries, {
    maxDayEntries: 2,
    maxDetailEntries: 3,
  });

  assert.deepEqual(keys.sort(), ['day-1', 'detail-1'].sort());
});

test('selectArticleCacheKeysToPrune respects reserved write slots', () => {
  const dayEntries = [
    { key: 'day-1', cachedAt: 100 },
    { key: 'day-2', cachedAt: 200 },
  ];
  const detailEntries = [
    { key: 'detail-1', cachedAt: 100 },
    { key: 'detail-2', cachedAt: 200 },
    { key: 'detail-3', cachedAt: 300 },
  ];

  const keys = selectArticleCacheKeysToPrune(dayEntries, detailEntries, {
    maxDayEntries: 2,
    maxDetailEntries: 3,
    reserveDaySlots: 1,
    reserveDetailSlots: 1,
  });

  assert.deepEqual(keys.sort(), ['day-1', 'detail-1'].sort());
});

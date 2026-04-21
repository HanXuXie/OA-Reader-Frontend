import test from 'node:test';
import assert from 'node:assert/strict';

import { mapWithConcurrencyLimit } from './async-batch.ts';

test('mapWithConcurrencyLimit preserves order while capping concurrent work', async () => {
  let active = 0;
  let maxActive = 0;

  const results = await mapWithConcurrencyLimit([1, 2, 3, 4], 2, async (item) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, item % 2 === 0 ? 5 : 1));
    active -= 1;
    return item * 10;
  });

  assert.deepEqual(results, [10, 20, 30, 40]);
  assert.equal(maxActive, 2);
});

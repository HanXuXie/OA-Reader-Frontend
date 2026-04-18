import test from 'node:test';
import assert from 'node:assert/strict';

import { createBufferedTextApplier } from './chat-stream-buffer.ts';

test('createBufferedTextApplier buffers multiple deltas into one flush', async () => {
  const flushed = [];
  const buffer = createBufferedTextApplier({
    delayMs: 10,
    onFlush: (text) => flushed.push(text),
  });

  buffer.push('校');
  buffer.push('园');
  buffer.push('助手');

  assert.deepEqual(flushed, []);

  await new Promise((resolve) => setTimeout(resolve, 30));

  assert.deepEqual(flushed, ['校园助手']);
});

test('createBufferedTextApplier flush emits immediately and clears pending timer', () => {
  const flushed = [];
  const buffer = createBufferedTextApplier({
    delayMs: 50,
    onFlush: (text) => flushed.push(text),
  });

  buffer.push('流式');
  buffer.push('输出');
  buffer.flush();

  assert.deepEqual(flushed, ['流式输出']);
});

test('createBufferedTextApplier cancel drops pending text', async () => {
  const flushed = [];
  const buffer = createBufferedTextApplier({
    delayMs: 10,
    onFlush: (text) => flushed.push(text),
  });

  buffer.push('不会');
  buffer.push('显示');
  buffer.cancel();

  await new Promise((resolve) => setTimeout(resolve, 30));

  assert.deepEqual(flushed, []);
});

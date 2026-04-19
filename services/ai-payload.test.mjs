import test from 'node:test';
import assert from 'node:assert/strict';

import { buildAskAiPayload, buildStreamAiChatPayload } from './ai-payload.ts';

test('buildAskAiPayload only keeps compat fields still in use', () => {
  assert.deepEqual(buildAskAiPayload('测试问题', 'conv-1'), {
    question: '测试问题',
    conversation_id: 'conv-1',
  });
});

test('buildStreamAiChatPayload keeps /chat request on the main contract', () => {
  assert.deepEqual(buildStreamAiChatPayload('测试问题', 'conv-1'), {
    message: '测试问题',
    conversation_id: 'conv-1',
  });
});

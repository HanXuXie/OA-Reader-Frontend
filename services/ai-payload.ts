export function buildAskAiPayload(question: string, conversationId?: string | null) {
  return {
    question,
    conversation_id: conversationId || undefined,
  };
}

export function buildStreamAiChatPayload(question: string, conversationId?: string | null) {
  return {
    message: question,
    conversation_id: conversationId || undefined,
  };
}

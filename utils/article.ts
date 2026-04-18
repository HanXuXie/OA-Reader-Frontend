import { normalizeArticleAttachments } from '@/utils/article-attachments';

export function getAttachmentsCount(value: unknown) {
  return normalizeArticleAttachments(
    Array.isArray(value) || typeof value === 'string' ? value : null
  ).length;
}

export function getPriority(title: string) {
  if (!title) {
    return 'normal';
  }
  if (title.includes('紧急') || title.includes('重要')) {
    return 'high';
  }
  return 'normal';
}
